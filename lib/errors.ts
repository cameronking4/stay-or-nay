/**
 * An error the person using the app can do something about.
 * The message is shown as is, so write it for them, not for a log.
 */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const notFound = () => new AppError('not_found', 404, "That trip doesn't exist, or it was deleted.");
export const notMember = () => new AppError('not_member', 403, 'Join the trip first.');
export const notOwner = () => new AppError('not_owner', 403, 'Only the person who started the trip can do that.');
export const noDatabase = () =>
  new AppError('no_database', 503, 'No database is connected yet. Set DATABASE_URL and redeploy.');
