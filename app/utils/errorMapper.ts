import axios from 'axios'
import { AppError, type AppErrorKind, type ProblemDetail } from '../types/api'

/**
 * Narrows an untrusted response before accessing its documented fields.
 * @param value - The decoded response value.
 * @returns Whether the value can be inspected as a record.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Accepts both the API envelope and a direct problem document without trusting either.
 * @param payload - The response body.
 * @returns Recognized problem fields, or null when the response is not an object.
 */
function extractProblem(payload: unknown): Partial<ProblemDetail> | null {
  if (!isRecord(payload)) return null
  const candidate = isRecord(payload.data) ? payload.data : payload
  const result: Partial<ProblemDetail> = {}
  if (typeof candidate.detail === 'string') result.detail = candidate.detail
  if (typeof candidate.title === 'string') result.title = candidate.title
  if (isRecord(candidate.fieldErrors)) {
    result.fieldErrors = Object.fromEntries(
      Object.entries(candidate.fieldErrors).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    )
  }
  return result
}

/**
 * Encodes the contract's status taxonomy in one place for all HTTP clients.
 * @param status - The response status, or zero when no response exists.
 * @returns The semantic error category.
 */
function statusKind(status: number): AppErrorKind {
  switch (status) {
    case 0: return 'NETWORK'
    case 400: return 'VALIDATION'
    case 401: return 'UNAUTHENTICATED'
    case 403: return 'FORBIDDEN'
    case 404: return 'NOT_FOUND'
    case 409: return 'CONFLICT'
    case 422: return 'BUSINESS_RULE'
    default: return 'SERVER'
  }
}

/**
 * Normalizes an Axios failure without exposing server or network internals to the UI.
 * @param error - The transport failure or an already normalized application error.
 * @returns An error with a stable kind, safe message and optional field errors.
 */
export function mapApiError(error: unknown): AppError {
  if (error instanceof AppError) return error
  const response = axios.isAxiosError<unknown>(error) ? error.response : undefined
  const status = response?.status ?? 0
  const kind = statusKind(status)
  const problem = extractProblem(response?.data)
  let message: string
  if (kind === 'NETWORK') {
    message = 'Unable to connect. Please try again.'
  } else if (kind === 'SERVER') {
    message = 'An unexpected server error occurred. Please try again.'
  } else {
    const payload = response?.data
    const envelopeMessage = isRecord(payload) && typeof payload.message === 'string'
      ? payload.message
      : undefined
    message = problem?.detail || problem?.title || envelopeMessage || 'The request could not be completed.'
  }
  return new AppError(kind, status, message, problem?.fieldErrors, error)
}
