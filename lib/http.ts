import type { z } from 'zod';
import { AppError } from './errors';

const MAX_BODY = 200_000;

/** Wraps a route: checks where the request came from and turns thrown errors into JSON. */
export function route<Context = unknown>(work: (request: Request, context: Context) => Promise<Response | object>) {
  return async (request: Request, context: Context): Promise<Response> => {
    try {
      if (request.method !== 'GET') sameOrigin(request);
      const result = await work(request, context);
      return result instanceof Response ? result : json(result);
    } catch (error) {
      if (error instanceof AppError) {
        return json({ code: error.code, message: error.message, ...error.extra }, error.status);
      }
      console.error(`${request.method} ${new URL(request.url).pathname} failed:`, error);
      return json({ code: 'broken', message: 'Something broke on our side. Try again.' }, 500);
    }
  };
}

export const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'private, no-store' } });

/**
 * The cookie is SameSite=Lax, so other sites can't send it with a POST. This also turns away
 * browsers that ignore that. Apps and scripts send no Origin header and no cookie of ours.
 */
function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return;
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!URL.canParse(origin) || new URL(origin).host !== host) {
    throw new AppError('wrong_origin', 403, 'That request came from another site.');
  }
}

export async function readBody<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new AppError('too_big', 413, 'That was too much text.');
  let body: unknown;
  try {
    body = JSON.parse(text || '{}');
  } catch {
    throw new AppError('bad_request', 400, "That request didn't make sense.");
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new AppError('bad_request', 400, result.error.issues[0]?.message ?? "That request didn't make sense.");
  }
  return result.data;
}
