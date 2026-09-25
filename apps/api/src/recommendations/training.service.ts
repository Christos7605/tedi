import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ModelStatus, type ModelSummary, type TrainingResult } from '@tedi/shared';
import { Interaction } from './entities/interaction.entity';
import { RecommendationModel } from './entities/recommendation-model.entity';
import { UserFactor } from './entities/user-factor.entity';
import { EventFactor } from './entities/event-factor.entity';
import {
  DEFAULT_MF_OPTIONS,
  trainBiasedMf,
  type BiasedMfOptions,
  type Rating,
} from './biased-mf';
import type { TrainDto } from './dto/train.dto';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class TrainingService {
  private readonly logger = new Logger(TrainingService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  // Function to train a biased MF model over every interaction, local bookings and views 
  // and any imported rows from the dataset
  async train(dto: TrainDto): Promise<TrainingResult> {
    // Get the training parameters
    const options: BiasedMfOptions = {
      ...DEFAULT_MF_OPTIONS,
      ...(dto.numFactors !== undefined ? { numFactors: dto.numFactors } : {}),
      ...(dto.learningRate !== undefined ? { learningRate: dto.learningRate } : {}),
      ...(dto.regularization !== undefined ? { regularization: dto.regularization } : {}),
      ...(dto.epochs !== undefined ? { epochs: dto.epochs } : {}),
      ...(dto.seed !== undefined ? { seed: dto.seed } : {}),
    };

    // Build the matrix
    const { ratings, userKeys, itemKeys } = await this.buildRatingMatrix();

    if (ratings.length < 5) {
      throw new BadRequestException(
        `Not enough interaction data to train (${ratings.length} ratings). ` +
          'Import the dataset or generate more bookings and views first.',
      );
    }

    const version = await this.nextVersion();
    const modelRepo = this.dataSource.getRepository(RecommendationModel);

    // We record as training first so a crash leaves evidence rather than failing silently
    const model = await modelRepo.save(
      modelRepo.create({
        version,
        status: ModelStatus.TRAINING,
        numFactors: options.numFactors,
        learningRate: options.learningRate,
        regularization: options.regularization,
        epochs: options.epochs,
        interactionCount: ratings.length,
      }),
    );

    try {
      const startedAt = Date.now();

      // We establish a baseline for comparison, which is predicting the global mean for everything
      const mean = ratings.reduce((sum, r) => sum + r.value, 0) / ratings.length;
      const baselineRmse = Math.sqrt(
        ratings.reduce((sum, r) => sum + (r.value - mean) ** 2, 0) / ratings.length,
      );

      this.logger.log(
        `Training model v${version}: ${ratings.length} ratings, ` +
          `${userKeys.length} users, ${itemKeys.length} events, k=${options.numFactors}`,
      );

      const trained = trainBiasedMf(ratings, userKeys.length, itemKeys.length, options);
      const durationMs = Date.now() - startedAt;

      const { persistedUserFactors, persistedEventFactors } = await this.persistFactors(
        model.id,
        trained,
        userKeys,
        itemKeys,
      );

      model.status = ModelStatus.READY;
      model.globalMean = trained.globalMean;
      model.trainRmse = trained.trainRmse;
      model.validationRmse = trained.validationRmse;
      model.trainingDurationMs = durationMs;
      model.trainedAt = new Date();
      await modelRepo.save(model);

      this.logger.log(
        `Model v${version} ready in ${durationMs}ms - ` +
          `train RMSE ${trained.trainRmse.toFixed(4)}, ` +
          `validation RMSE ${trained.validationRmse?.toFixed(4) ?? 'n/a'} ` +
          `(baseline ${baselineRmse.toFixed(4)})`,
      );

      const validation = trained.validationRmse;
      return {
        ...this.toSummary(model),
        baselineRmse,
        improvementPercent:
          validation !== null && baselineRmse > 0
            ? Number((100 * (1 - validation / baselineRmse)).toFixed(2))
            : null,
        epochsRun: trained.epochsRun,
        persistedUserFactors,
        persistedEventFactors,
      };
    } catch (error: unknown) {
      model.status = ModelStatus.FAILED;
      model.errorMessage = (error as Error).message;
      await modelRepo.save(model);
      this.logger.error(`Model v${version} failed: ${(error as Error).message}`);
      throw error;
    }
  }

  // Function to build the training matrix, by collapsing the interactions table into one rating per (user, event)
  // A user who viewed an event AND booked it has two rows, so we keep the maximum, as booking is the stronger, 
  // more reliable signal
  private async buildRatingMatrix(): Promise<{
    ratings: Rating[];
    userKeys: string[];
    itemKeys: string[];
  }> {
    const rows = await this.dataSource.getRepository(Interaction).find({
      select: {
        userId: true,
        eventId: true,
        externalUserRef: true,
        externalEventRef: true,
        rating: true,
      },
    });

    const userIndex = new Map<string, number>();
    const itemIndex = new Map<string, number>();
    const userKeys: string[] = [];
    const itemKeys: string[] = [];
    const best = new Map<string, Rating>();

    for (const row of rows) {
      // Local rows rely on the UUID, whereas imported rows rely on their dataset id,
      // thus we prefix them so the two namespaces cannot collide
      const userKey = row.userId ?? `ext:${row.externalUserRef ?? ''}`;
      const itemKey = row.eventId ?? `ext:${row.externalEventRef ?? ''}`;
      if (userKey === 'ext:' || itemKey === 'ext:') continue;

      let u = userIndex.get(userKey);
      if (u === undefined) {
        u = userKeys.length;
        userIndex.set(userKey, u);
        userKeys.push(userKey);
      }

      let i = itemIndex.get(itemKey);
      if (i === undefined) {
        i = itemKeys.length;
        itemIndex.set(itemKey, i);
        itemKeys.push(itemKey);
      }

      const pairKey = `${u}:${i}`;
      const existing = best.get(pairKey);
      const value = Number(row.rating);
      if (!existing || value > existing.value) {
        best.set(pairKey, { userIndex: u, itemIndex: i, value });
      }
    }

    return { ratings: [...best.values()], userKeys, itemKeys };
  }

  // Function that persists factors for local users and events
  private async persistFactors(
    modelId: string,
    trained: { userFactors: Float64Array; itemFactors: Float64Array; userBias: Float64Array; itemBias: Float64Array; numFactors: number },
    userKeys: string[],
    itemKeys: string[],
  ): Promise<{ persistedUserFactors: number; persistedEventFactors: number }> {
    const { numFactors } = trained;

    return this.dataSource.transaction(async (manager: EntityManager) => {
      const userRows: UserFactor[] = [];
      for (let u = 0; u < userKeys.length; u += 1) {
        const key = userKeys[u];
        // If the user is imported, we skip
        if (!UUID_PATTERN.test(key)) continue;
        userRows.push(
          manager.create(UserFactor, {
            modelId,
            userId: key,
            factors: Array.from(trained.userFactors.slice(u * numFactors, (u + 1) * numFactors)),
            bias: trained.userBias[u],
          }),
        );
      }

      const eventRows: EventFactor[] = [];
      for (let i = 0; i < itemKeys.length; i += 1) {
        const key = itemKeys[i];
        // If the event is imported, we skip
        if (!UUID_PATTERN.test(key)) continue;
        eventRows.push(
          manager.create(EventFactor, {
            modelId,
            eventId: key,
            factors: Array.from(trained.itemFactors.slice(i * numFactors, (i + 1) * numFactors)),
            bias: trained.itemBias[i],
          }),
        );
      }

      if (userRows.length > 0) await manager.save(UserFactor, userRows, { chunk: 200 });
      if (eventRows.length > 0) await manager.save(EventFactor, eventRows, { chunk: 200 });

      return {
        persistedUserFactors: userRows.length,
        persistedEventFactors: eventRows.length,
      };
    });
  }

  // Helper function to list all recommendation models
  async listModels(): Promise<ModelSummary[]> {
    const models = await this.dataSource
      .getRepository(RecommendationModel)
      .find({ order: { version: 'DESC' }, take: 20 });
    return models.map((model) => this.toSummary(model));
  }

  // Helper funtion to get the next available version for a model
  private async nextVersion(): Promise<number> {
    const row = await this.dataSource
      .getRepository(RecommendationModel)
      .createQueryBuilder('model')
      .select('COALESCE(MAX(model.version), 0)', 'max')
      .getRawOne<{ max: string }>();
    return Number(row?.max ?? 0) + 1;
  }

  // Helper function to sanitize a model description
  private toSummary(model: RecommendationModel): ModelSummary {
    return {
      id: model.id,
      version: model.version,
      status: model.status,
      globalMean: Number(model.globalMean),
      numFactors: model.numFactors,
      learningRate: Number(model.learningRate),
      regularization: Number(model.regularization),
      epochs: model.epochs,
      interactionCount: model.interactionCount,
      trainRmse: model.trainRmse === null ? null : Number(model.trainRmse),
      validationRmse: model.validationRmse === null ? null : Number(model.validationRmse),
      trainingDurationMs: model.trainingDurationMs,
      trainedAt: model.trainedAt ? model.trainedAt.toISOString() : null,
      errorMessage: model.errorMessage,
    };
  }
}