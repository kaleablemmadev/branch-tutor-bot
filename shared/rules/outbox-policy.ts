// Retry policy for the outbound Telegram queue (OutboundMessage).
// Shared by the bot worker and the web app. The web app keeps an identical copy in src/lib/outbox-policy.ts;
// both repos run the same golden test, so any change must be made in both places.

export const OUTBOX_MAX_ATTEMPTS = 8;
export const OUTBOX_MAX_DELAY_SECONDS = 3600;
export const OUTBOX_LEASE_SECONDS = 120;

// Seconds to wait before the next attempt. Telegram's retry_after wins when it is provided.
export function retryDelaySeconds(attempts: number, retryAfterSeconds?: number): number {
    if (retryAfterSeconds && retryAfterSeconds > 0) {
        return Math.min(Math.ceil(retryAfterSeconds), OUTBOX_MAX_DELAY_SECONDS);
    }
    const exponent = Math.max(0, attempts - 1);
    return Math.min(5 * 2 ** exponent, OUTBOX_MAX_DELAY_SECONDS);
}

// Permanent failures (blocked bot, deleted chat, malformed request) are never retried.
// Rate limits, server errors and a bad or missing token are retried, so messages are not lost to a config mistake.
export function classifyTelegramError(code: number | undefined): 'PERMANENT' | 'RETRY' {
    if (code === undefined) return 'RETRY';
    if (code === 401 || code === 404 || code === 429 || code >= 500) return 'RETRY';
    return 'PERMANENT';
}
