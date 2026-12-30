import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { attachDatabasePool } from '@vercel/functions';
import { Pool } from 'pg';
import { noDatabase } from './errors';
import { migrate } from './schema';

export type Query = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export type Db = {
  query: Query;
  /** Runs the work in one transaction and rolls back if it throws. */
  tx<T>(work: (query: Query) => Promise<T>): Promise<T>;
};

/** Neon and the other Postgres options on Vercel set one of these for you. */
const postgresUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || '';

/**
 * With no DATABASE_URL, development uses PGlite: real Postgres, in a folder, no setup.
 * Production has to ask for it by name, because on a serverless host that folder disappears.
 */
const localDir = () => process.env.PGLITE_DIR || (process.env.NODE_ENV === 'production' ? '' : '.data/pglite');

export const hasDatabase = () => Boolean(postgresUrl() || localDir());

// Kept on globalThis so hot reloads in development reuse the same connection.
const shared = globalThis as typeof globalThis & { stayOrNayDb?: Promise<Db> };
// Not kept there on purpose. A hot reload checks the tables again, so a new migration runs without a restart.
let ready: Promise<Db> | undefined;

export async function getDb(): Promise<Db> {
  if (!hasDatabase()) throw noDatabase();
  ready ??= open().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}

async function open(): Promise<Db> {
  shared.stayOrNayDb ??= connect().catch((error) => {
    shared.stayOrNayDb = undefined;
    throw error;
  });
  const db = await shared.stayOrNayDb;
  await migrate(db);
  return db;
}

const connect = async () => (postgresUrl() ? openPostgres(postgresUrl()) : openLocal(localDir()));

function openPostgres(connectionString: string): Db {
  const pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 10_000 });
  // Without a listener, a dropped idle connection would take the whole function down.
  pool.on('error', (error) => console.error('postgres connection lost:', error.message));
  // Closes idle connections before Vercel suspends the function.
  attachDatabasePool(pool);

  return {
    query: async (sql, params) => (await pool.query(sql, params)).rows,
    async tx(work) {
      const client = await pool.connect();
      // The query in flight rejects by itself. Without a listener the same error would also end the process.
      const ignore = () => {};
      client.on('error', ignore);
      try {
        await client.query('begin');
        const result = await work(async (sql, params) => (await client.query(sql, params)).rows);
        await client.query('commit');
        client.release();
        return result;
      } catch (error) {
        // If the rollback fails the connection is broken, so drop it instead of reusing it.
        await client.query('rollback').then(
          () => client.release(),
          () => client.release(true),
        );
        throw error;
      } finally {
        client.off('error', ignore);
      }
    },
  };
}

/** `dir` is a folder, or `memory://` for tests. */
export async function openLocal(dir: string): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  if (!dir.includes('://')) await mkdir(dirname(dir), { recursive: true });
  const lite = await PGlite.create(dir);
  return {
    query: async <T>(sql: string, params?: unknown[]) => (await lite.query<T>(sql, params)).rows,
    tx: (work) =>
      lite.transaction((tx) => work(async <T>(sql: string, params?: unknown[]) => (await tx.query<T>(sql, params)).rows)),
  };
}
