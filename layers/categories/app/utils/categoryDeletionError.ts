import { AppError } from '../../../../app/types/api'

/**
 * Converts a normalized deletion failure into row-preserving UI feedback.
 * @param error - The mutation failure.
 * @param fallback - The generic fallback for transport and server failures.
 * @returns A safe message, or null when authentication and forbidden handling owns the response.
 */
export function categoryDeletionError(error: unknown, fallback: string): string | null {
  if (error instanceof AppError && (error.kind === 'FORBIDDEN' || error.kind === 'UNAUTHENTICATED')) return null
  if (error instanceof AppError && error.kind !== 'SERVER' && error.kind !== 'NETWORK') return error.message
  return fallback
}
