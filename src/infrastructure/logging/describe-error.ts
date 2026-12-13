/**
 * Describes an error for the logs without its message, which can carry clinical data.
 *
 * @param error - Anything that was thrown.
 * @returns The name and the code of the error, e.g. `MongoServerError (code: 11000)`.
 * A thrown value without a name, like a string, is `UnknownError`.
 */
export function describeError(error: unknown): string {
  const thrownValue = (error ?? {}) as {
    name?: string;
    code?: string | number;
  };
  const errorName = thrownValue.name ?? 'UnknownError';
  const errorCode = thrownValue.code ?? 'none';

  return `${errorName} (code: ${errorCode})`;
}
