import { Pool, type PoolClient, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var __aquaPool: Pool | undefined;
}

export function getPool(): Pool {
  if (!global.__aquaPool) {
    global.__aquaPool = new Pool({
      connectionString:
        process.env.DATABASE_URL ?? "postgresql://aquacontrol:aquacontrol@localhost:5432/aquacontrol",
      max: 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return global.__aquaPool;
}

export type DbRole = "user" | "support" | "admin" | "service";

/**
 * Executes a callback inside a PostgreSQL transaction scoped to a tenant/role
 * so Row-Level Security (RLS) policies in `003_rls.sql` are strictly enforced.
 */
export async function withTenant<T>(
  ctx: { userId: string | null; role: DbRole },
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [ctx.userId ?? ""]);
    await client.query("SELECT set_config('app.current_role', $1, true)", [ctx.role]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<{ rows: T[]; rowCount: number }> {
  const res = await getPool().query<T>(text, params);
  return { rows: res.rows, rowCount: res.rowCount ?? 0 };
}
