import type { Db } from './db';

/**
 * Each entry runs once, in order, inside one transaction. Add new ones at the end
 * and never edit one that has shipped.
 */
const MIGRATIONS: string[][] = [
  [
    `create table users (
      id text primary key,
      name text not null default '',
      created_at timestamptz not null default now()
    )`,
    // One row per browser. A person can have several.
    `create table sessions (
      token_hash text primary key,
      user_id text not null references users(id) on delete cascade,
      created_at timestamptz not null default now()
    )`,
    `create index sessions_user on sessions (user_id)`,
    `create table device_links (
      code_hash text primary key,
      user_id text not null references users(id) on delete cascade,
      expires_at timestamptz not null
    )`,
    `create table trips (
      id text primary key,
      name text,
      check_in date,
      check_out date,
      guests int,
      owner_id text not null references users(id),
      winner_id text,
      version int not null default 1,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )`,
    `create table members (
      trip_id text not null references trips(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      joined_at timestamptz not null default now(),
      primary key (trip_id, user_id)
    )`,
    `create index members_user on members (user_id)`,
    `create table homes (
      id text primary key,
      trip_id text not null references trips(id) on delete cascade,
      listing_id text not null,
      facts jsonb not null,
      note text,
      added_by text not null references users(id),
      added_at timestamptz not null default now(),
      unique (trip_id, listing_id)
    )`,
    `alter table trips add constraint trips_winner foreign key (winner_id) references homes(id) on delete set null`,
    `create table votes (
      home_id text not null references homes(id) on delete cascade,
      user_id text not null references users(id) on delete cascade,
      value smallint not null check (value between 1 and 3),
      voted_at timestamptz not null default now(),
      primary key (home_id, user_id)
    )`,
    `create index votes_user on votes (user_id)`,
    // Listing previews we already read, so a popular home is only fetched once a week.
    `create table listings (
      listing_id text primary key,
      facts jsonb not null,
      fetched_at timestamptz not null default now()
    )`,
    `create table rate_limits (
      key text not null,
      bucket int not null,
      hits int not null,
      expires_at timestamptz not null,
      primary key (key, bucket)
    )`,
    `create index rate_limits_expiry on rate_limits (expires_at)`,
  ],
  [
    // What's around a spot, map included. Drawn once, then shared by every home near it.
    `create table areas (
      spot text primary key,
      area jsonb not null,
      drawn_at timestamptz not null default now()
    )`,
  ],
];

const LOCK = 7_270_001;

/**
 * Runs on the first query of every cold start. It costs one small read when there is
 * nothing to do, and the lock keeps parallel functions from migrating at once.
 */
export async function migrate(db: Db): Promise<void> {
  if ((await current(db)) >= MIGRATIONS.length) return;
  await db.tx(async (query) => {
    await query(`select pg_advisory_xact_lock(${LOCK})`);
    await query(`create table if not exists schema_version (version int not null)`);
    const [row] = await query<{ version: number }>(`select coalesce(max(version), 0)::int as version from schema_version`);
    for (const [index, statements] of MIGRATIONS.entries()) {
      if (index < (row?.version ?? 0)) continue;
      for (const statement of statements) await query(statement);
      await query(`insert into schema_version (version) values ($1)`, [index + 1]);
    }
  });
}

async function current(db: Db): Promise<number> {
  const [table] = await db.query<{ name: string | null }>(`select to_regclass('schema_version')::text as name`);
  if (!table?.name) return 0;
  const [row] = await db.query<{ version: number }>(`select coalesce(max(version), 0)::int as version from schema_version`);
  return row?.version ?? 0;
}
