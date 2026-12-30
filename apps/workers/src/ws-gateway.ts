import crypto from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import { Pool } from "pg";
import { createClient } from "redis";
import { config } from "./config";

const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });
const redisSub = createClient({ url: config.redisUrl });

// Map<userId, Set<WebSocket>>
const clientsByUser = new Map<string, Set<WebSocket>>();

function sha256Hex(v: string): string {
  return crypto.createHash("sha256").update(v).digest("hex");
}

async function authenticateToken(token: string | null): Promise<{ userId: string; role: string } | null> {
  if (!token) return null;
  const res = await pool.query<{ user_id: string; role: string; status: string }>(
    `SELECT s.user_id, u.role, u.status
     FROM user_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()`,
    [sha256Hex(token)]
  );
  const row = res.rows[0];
  if (!row || row.status !== "active") return null;
  return { userId: row.user_id, role: row.role };
}

async function main() {
  redisSub.on("error", (e) => console.error("[WS Redis]", e.message));
  await redisSub.connect();

  await redisSub.pSubscribe("tenant:*", (message, channel) => {
    const ownerId = channel.slice("tenant:".length);
    const sockets = clientsByUser.get(ownerId);
    if (!sockets) return;
    for (const ws of sockets) {
      if (ws.readyState === ws.OPEN) {
        ws.send(message);
      }
    }
  });

  const wss = new WebSocketServer({ port: config.wsPort, path: "/ws" });
  console.log(`[WS Gateway] Listening on ws://0.0.0.0:${config.wsPort}/ws`);

  wss.on("connection", async (ws, req) => {
    const reqUrl = new URL(req.url ?? "/ws", "http://localhost");
    const authHeader = req.headers.authorization;
    const token =
      authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : reqUrl.searchParams.get("token");

    const session = await authenticateToken(token).catch(() => null);
    if (!session) {
      ws.close(4401, "Unauthorized");
      return;
    }

    let bucket = clientsByUser.get(session.userId);
    if (!bucket) {
      bucket = new Set();
      clientsByUser.set(session.userId, bucket);
    }
    bucket.add(ws);
    ws.send(JSON.stringify({ type: "connected", userId: session.userId }));

    ws.on("close", () => {
      bucket?.delete(ws);
      if (bucket && bucket.size === 0) clientsByUser.delete(session.userId);
    });
  });
}

main().catch((err) => {
  console.error("[WS Fatal]", err);
  process.exit(1);
});
