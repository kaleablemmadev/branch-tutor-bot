// src/outbox.ts
// Sends messages queued by the web app (OutboundMessage), with retries and backoff.
// Rows are claimed with a lease, so several workers never send the same message twice.
import { pool } from './db.js';
import {
  OUTBOX_LEASE_SECONDS,
  OUTBOX_MAX_ATTEMPTS,
  classifyTelegramError,
  retryDelaySeconds,
} from '../../shared/rules/outbox-policy.js';

type Claimed = { id: string; recipient: string; text: string; attempts: number };

export async function drainOutbox(api: { sendMessage: (chatId: number, text: string) => Promise<unknown> }): Promise<void> {
  const { rows } = await pool.query<Claimed>(
    `WITH due AS (
       SELECT id FROM "OutboundMessage"
       WHERE status = 'PENDING' AND "nextAttemptAt" <= now()
       ORDER BY "nextAttemptAt"
       LIMIT 20
       FOR UPDATE SKIP LOCKED
     )
     UPDATE "OutboundMessage" o
     SET "nextAttemptAt" = now() + make_interval(secs => $1)
     FROM due WHERE o.id = due.id
     RETURNING o.id, o.recipient, o.text, o.attempts`,
    [OUTBOX_LEASE_SECONDS],
  );

  for (const row of rows) {
    const attempts = row.attempts + 1;
    try {
      await api.sendMessage(Number(row.recipient), row.text);
      await pool.query(`UPDATE "OutboundMessage" SET status = 'SENT', attempts = $2, "sentAt" = now() WHERE id = $1`, [row.id, attempts]);
    } catch (err) {
      const code = (err as { error_code?: number }).error_code;
      const retryAfter = (err as { parameters?: { retry_after?: number } }).parameters?.retry_after;
      const message = String((err as Error)?.message ?? err).slice(0, 300);
      const permanent = classifyTelegramError(code) === 'PERMANENT' || attempts >= OUTBOX_MAX_ATTEMPTS;
      if (permanent) {
        await pool.query(`UPDATE "OutboundMessage" SET status = 'FAILED', attempts = $2, "lastError" = $3 WHERE id = $1`, [row.id, attempts, message]);
      } else {
        const delay = retryDelaySeconds(attempts, retryAfter);
        await pool.query(
          `UPDATE "OutboundMessage" SET attempts = $2, "lastError" = $3, "nextAttemptAt" = now() + make_interval(secs => $4) WHERE id = $1`,
          [row.id, attempts, message, delay],
        );
      }
    }
  }
}
