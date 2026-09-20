import { Column, Entity, Index, OneToMany } from 'typeorm';
import { ModelStatus } from '@tedi/shared';
import { BaseEntity } from '../../common/entities/base.entity';
import { UserFactor } from './user-factor.entity';
import { EventFactor } from './event-factor.entity';

// Maps the class to recommendation_models table and inherits the 3 fields from BaseEntity
@Entity('recommendation_models')
@Index('idx_rec_models_status', ['status'])
export class RecommendationModel extends BaseEntity {
  // Version of the model
  @Column({ type: 'integer' })
  version!: number;

  // Status of the model
  @Column({ type: 'enum', enum: ModelStatus, default: ModelStatus.TRAINING })
  status!: ModelStatus;

  // μ parameter, meaning the global mean rating
  @Column({ type: 'double precision', default: 0 })
  globalMean!: number;

  // Hyper-parameters, which we store so a run can be reproduced
  @Column({ type: 'integer' })
  numFactors!: number;

  @Column({ type: 'double precision' })
  learningRate!: number;

  @Column({ type: 'double precision' })
  regularization!: number;

  @Column({ type: 'integer' })
  epochs!: number;

  // Training outcome of the model
  @Column({ type: 'integer', default: 0 })
  interactionCount!: number;

  @Column({ type: 'double precision', nullable: true })
  trainRmse!: number | null;

  @Column({ type: 'double precision', nullable: true })
  validationRmse!: number | null;

  @Column({ type: 'integer', nullable: true })
  trainingDurationMs!: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  trainedAt!: Date | null;

  @Column({ type: 'text', nullable: true })
  errorMessage!: string | null;

  @OneToMany(() => UserFactor, (factor) => factor.model)
  userFactors!: UserFactor[];

  @OneToMany(() => EventFactor, (factor) => factor.model)
  eventFactors!: EventFactor[];
}