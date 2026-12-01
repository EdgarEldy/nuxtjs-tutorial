/**
 * Describes the API envelope shared by successful and failed responses.
 * @typeParam T - The response data contained in the envelope.
 */
export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  timestamp: string
}

/**
 * Represents a page returned by the API using zero-based page numbering.
 * @typeParam T - The type of each item in the page.
 */
export interface PageResponse<T> {
  content: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

/** Describes the documented problem details returned by the API. */
export interface ProblemDetail {
  type?: string
  title: string
  status: number
  detail: string
  instance: string
  fieldErrors?: Record<string, string>
}

/** Restricts error handling to the documented user-facing behaviors. */
export type AppErrorKind =
  | 'VALIDATION'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'BUSINESS_RULE'
  | 'SERVER'
  | 'NETWORK'

/** Normalizes transport failures into a stable shape for the UI. */
export class AppError extends Error {
  readonly kind: AppErrorKind
  readonly status: number
  readonly fieldErrors?: Record<string, string>

  /**
   * Preserves the underlying failure while exposing a safe error category.
   * @param kind - The semantic error category.
   * @param status - The HTTP status, or zero when no response exists.
   * @param message - The message intended for the user.
   * @param fieldErrors - Optional validation errors indexed by field.
   * @param cause - The original failure, retained for diagnostics.
   * @returns The normalized error.
   */
  constructor(
    kind: AppErrorKind,
    status: number,
    message: string,
    fieldErrors?: Record<string, string>,
    cause?: unknown,
  ) {
    super(message, { cause })
    this.name = 'AppError'
    this.kind = kind
    this.status = status
    this.fieldErrors = fieldErrors
  }
}
