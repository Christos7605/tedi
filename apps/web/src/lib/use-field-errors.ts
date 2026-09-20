import { useCallback, useState } from 'react';
import type { ZodType } from 'zod';
import { ApiError } from '../api/http';

export type FieldErrors<T> = Partial<Record<keyof T & string, string>>;

export function useFieldErrors<T extends Record<string, unknown>>() {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<T>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const clear = useCallback(() => {
    setFieldErrors({});
    setFormError(null);
  }, []);

  const clearField = useCallback((field: keyof T & string) => {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  // Returns parsed data, or null after recording the validation errors
  const validate = useCallback((schema: ZodType<T>, values: unknown): T | null => {
    const result = schema.safeParse(values);
    if (result.success) {
      setFieldErrors({});
      return result.data;
    }

    const errors: FieldErrors<T> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && !errors[key as keyof T & string]) {
        errors[key as keyof T & string] = issue.message;
      }
    }
    setFieldErrors(errors);
    setFormError(null);
    return null;
  }, []);

  const applyApiError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.field) {
      setFieldErrors((current) => ({
        ...current,
        [error.field as keyof T & string]: error.message,
      }));
      setFormError(null);
      return;
    }
    setFormError(
      error instanceof Error ? error.message : 'The request could not be completed.',
    );
  }, []);

  return { fieldErrors, formError, setFormError, clear, clearField, validate, applyApiError };
}