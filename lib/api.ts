/** Talks to our own API from the browser. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly data: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const offline = () => new ApiError('offline', 0, "Can't reach the server. Check your connection.");

export async function call<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  seconds = 15,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method,
      signal: AbortSignal.timeout(seconds * 1000),
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw offline();
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(data?.code ?? 'broken', response.status, data?.message ?? 'Something broke on our side. Try again.', data ?? {});
  }
  // The connection can drop half way through a good answer.
  if (data === null) throw offline();
  return data as T;
}

/** What to tell someone when a call failed. */
export const problem = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Try again.');
