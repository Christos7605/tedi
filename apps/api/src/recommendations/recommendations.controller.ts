import { Body, Controller, DefaultValuePipe, Get, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  UserRole,
  type ModelSummary,
  type RecommendationsResponse,
  type TrainingResult,
} from '@tedi/shared';
import { RecommendationsService } from './recommendations.service';
import { TrainingService } from './training.service';
import { TrainDto } from './dto/train.dto';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/interfaces/jwt-payload.interface';

@ApiTags('recommendations')
@ApiBearerAuth()
@Controller('recommendations')
export class RecommendationsController {
  constructor(
    private readonly recommendations: RecommendationsService,
    private readonly training: TrainingService,
  ) {}

  // Endpoint to get the recommended events for the authenticated user
  @Get()
  @ApiOperation({ summary: 'Recommended events for the authenticated user' })
  forUser(
    @CurrentUser() user: AuthenticatedUser,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<RecommendationsResponse> {
    return this.recommendations.forUser(user.id, Math.min(Math.max(limit, 1), 50));
  }

  // Endppoint for an admin to train the model
  @Post('train')
  @Roles(UserRole.ADMIN)
  @Throttle({ default: { limit: 10, ttl: 300_000 } })
  @ApiOperation({ summary: 'Train a new Biased MF model (administrator only)' })
  train(@Body() dto: TrainDto): Promise<TrainingResult> {
    return this.training.train(dto);
  }

  // Endpoint for an admin to get all training models
  @Get('models')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Training history with RMSE metrics' })
  models(): Promise<ModelSummary[]> {
    return this.training.listModels();
  }
}