import { z } from 'zod';
import { ModelStatus } from '../enums';

// Different types of recommendation
export const RecommendationSource = {
  // Biased MF prediction from trained factors
  MODEL: 'MODEL',
  // Cold start, meaning the user has interactions but no trained factors yet
  CONTENT: 'CONTENT',
  // Cold start, meaning the user has no history at all, and we fall back to what event is popular
  POPULAR: 'POPULAR',
} as const;
export type RecommendationSource =
  (typeof RecommendationSource)[keyof typeof RecommendationSource];

export const RecommendedEventSchema = z.object({
  eventId: z.string().uuid(),
  code: z.string(),
  title: z.string(),
  eventType: z.string(),
  city: z.string(),
  startDateTime: z.string(),
  coverPhoto: z.string().nullable(),
  minPrice: z.number().nullable(),
  // Predicted rating model
  score: z.number(),
  reason: z.string(),
});
export type RecommendedEvent = z.infer<typeof RecommendedEventSchema>;

export const RecommendationsResponseSchema = z.object({
  source: z.nativeEnum(RecommendationSource),
  modelVersion: z.number().int().nullable(),
  items: z.array(RecommendedEventSchema),
});
export type RecommendationsResponse = z.infer<typeof RecommendationsResponseSchema>;

export const TrainingMetricSchema = z.object({
  epoch: z.number().int(),
  trainRmse: z.number(),
  validationRmse: z.number().nullable(),
});
export type TrainingMetric = z.infer<typeof TrainingMetricSchema>;

export const ModelSummarySchema = z.object({
  id: z.string().uuid(),
  version: z.number().int(),
  status: z.nativeEnum(ModelStatus),
  globalMean: z.number(),
  numFactors: z.number().int(),
  learningRate: z.number(),
  regularization: z.number(),
  epochs: z.number().int(),
  interactionCount: z.number().int(),
  trainRmse: z.number().nullable(),
  validationRmse: z.number().nullable(),
  trainingDurationMs: z.number().int().nullable(),
  trainedAt: z.string().nullable(),
  errorMessage: z.string().nullable(),
});
export type ModelSummary = z.infer<typeof ModelSummarySchema>;

// Result of a training run, including the baseline it is compared against
export const TrainingResultSchema = ModelSummarySchema.extend({
  baselineRmse: z.number().nullable(),
  improvementPercent: z.number().nullable(),
  epochsRun: z.number().int(),
  persistedUserFactors: z.number().int(),
  persistedEventFactors: z.number().int(),
});
export type TrainingResult = z.infer<typeof TrainingResultSchema>;