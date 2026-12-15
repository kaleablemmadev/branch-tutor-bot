// src/job-runner.ts
// Runs one scheduled job at a time across all worker replicas, and isolates failures:
// a failing job is logged and does not stop the other jobs in the same cycle.
import { pool } from './db.js';

const JOB_TIMEOUT_MS = 120_000;

export async function runJob(name: string, job: () => Promise<void>): Promise<void> {
    const client = await pool.connect();
    let locked = false;
    try {
        // Session-level advisory lock: if another replica holds it, skip this cycle.
        const { rows } = await client.query<{ ok: boolean }>(
            'SELECT pg_try_advisory_lock(hashtext($1)) AS ok',
            [`job:${name}`],
        );
        locked = rows[0]?.ok === true;
        if (!locked) return;

        let timer: NodeJS.Timeout | undefined;
        const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`timed out after ${JOB_TIMEOUT_MS} ms`)), JOB_TIMEOUT_MS);
        });
        try {
            await Promise.race([job(), timeout]);
        } finally {
            if (timer) clearTimeout(timer);
        }
    } catch (err) {
        console.error(`Job ${name} failed:`, err);
    } finally {
        if (locked) {
            try {
                await client.query('SELECT pg_advisory_unlock(hashtext($1))', [`job:${name}`]);
                client.release();
            } catch {
                // If unlocking fails, destroy the connection; the session lock is released with it.
                client.release(true);
            }
        } else {
            client.release();
        }
    }
}
