import { AppError } from '../../../../app/types/api'

/**
 * Converts a normalized deletion failure into row-preserving UI feedback.
 * @param error - The mutation failure.
 * @param fallback - The generic fallback for transport and server failures.
 * @returns A safe message, or null when authentication and forbidden handling owns the response.
 */
export function rbacDeletionError(error: unknown, fallback: string): string | null {
  if (error instanceof AppError && ['FORBIDDEN', 'UNAUTHENTICATED'].includes(error.kind)) return null
  if (error instanceof AppError && !['SERVER', 'NETWORK'].includes(error.kind)) return error.message
  return fallback
}
