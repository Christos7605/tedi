import type { ValueTransformer } from 'typeorm';

// Class to convert numeric from database (which is a string) to a number (int or float) at the application
export const numericTransformer: ValueTransformer = {
  to: (value: number | null): number | null => value,
  from: (value: string | null): number | null =>
    value === null || value === undefined ? null : Number.parseFloat(value),
};