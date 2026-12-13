import axios from 'axios';
import type { ApiErrorPayload } from '../types/api';

/**
 * Extracts a user-friendly error message from an Axios or generic error.
 */
export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (axios.isAxiosError<ApiErrorPayload>(error)) {
    const apiError = error.response?.data?.error;
    if (apiError?.details && apiError.details.length > 0 && apiError.details[0]?.message) {
      return apiError.details[0].message;
    }
    if (apiError?.message) {
      return apiError.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
