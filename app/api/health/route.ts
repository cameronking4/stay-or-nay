import { getDb, hasDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** For a quick look after a deploy: is there a database, and does it answer? */
export async function GET() {
  if (!hasDatabase()) return Response.json({ ok: false, database: 'missing' }, { status: 503 });
  try {
    await (await getDb()).query('select 1');
    return Response.json({ ok: true, database: 'connected' });
  } catch (error) {
    console.error('health check failed:', error);
    return Response.json({ ok: false, database: 'unreachable' }, { status: 503 });
  }
}
