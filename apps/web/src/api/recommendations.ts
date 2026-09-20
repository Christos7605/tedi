import {
  ModelSummarySchema,
  RecommendationsResponseSchema,
  TrainingResultSchema,
  type ModelSummary,
  type RecommendationsResponse,
  type TrainingResult,
} from '@tedi/shared';
import { z } from 'zod';
import { request } from './http';

export interface TrainOptions {
  numFactors?: number;
  learningRate?: number;
  regularization?: number;
  epochs?: number;
  seed?: number;
}

// Actions related to recommendations
export const recommendationsApi = {
  forUser(limit = 10): Promise<RecommendationsResponse> {
    return request('/recommendations', {
      query: { limit },
      schema: RecommendationsResponseSchema,
    });
  },

  train(options: TrainOptions = {}): Promise<TrainingResult> {
    return request('/recommendations/train', {
      method: 'POST',
      body: options,
      schema: TrainingResultSchema,
    });
  },

  models(): Promise<ModelSummary[]> {
    return request('/recommendations/models', { schema: z.array(ModelSummarySchema) });
  },
};