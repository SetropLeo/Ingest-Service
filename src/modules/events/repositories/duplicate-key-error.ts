const DUPLICATE_KEY_ERROR_CODE = 11000;

/**
 * Tells whether MongoDB refused a write because a unique index already has the value.
 *
 * @param error - Anything that was thrown by a write.
 */
export function isDuplicateKeyError(error: unknown): boolean {
  const operationError = (error ?? {}) as { code?: number };

  return operationError.code === DUPLICATE_KEY_ERROR_CODE;
}
