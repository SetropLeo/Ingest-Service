/**
 * Describes an error for the logs without its message, which can carry clinical data.
 *
 * @param error - Anything that was thrown.
 * @returns The name and the code of the error, e.g. `MongoServerError (code: 11000)`.
 * A thrown value without a name, like a string, is `UnknownError`.
 */
export function describeError(error: unknown): string {
  const thrownValue = (error ?? {}) as { code?: string | number };
  const errorName = getErrorName(error);
  const errorCode = thrownValue.code ?? 'none';

  return `${errorName} (code: ${errorCode})`;
}

/**
 * Reads only the name of an error, which is safe to store and to log.
 *
 * @param error - Anything that was thrown.
 * @returns The name of the error, or `UnknownError` for a value without one.
 */
export function getErrorName(error: unknown): string {
  const thrownValue = (error ?? {}) as { name?: string };

  return thrownValue.name ?? 'UnknownError';
}
