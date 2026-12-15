import { beforeEach, describe, expect, it, vi } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../src/db.js', () => ({ pool: { query } }));

import { drainOutbox } from '../src/outbox.js';

describe('drainOutbox', () => {
  beforeEach(() => query.mockReset());

  it('sends a claimed message and marks it SENT', async () => {
    query
      .mockResolvedValueOnce({
        rows: [{ id: 'message-1', recipient: '12345', text: 'Your application was accepted.', attempts: 0 }],
      })
      .mockResolvedValueOnce({ rowCount: 1 });
    const sendMessage = vi.fn().mockResolvedValue({});

    await drainOutbox({ sendMessage });

    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('FOR UPDATE SKIP LOCKED'), [120]);
    expect(sendMessage).toHaveBeenCalledWith(12345, 'Your application was accepted.');
    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("status = 'SENT'"),
      ['message-1', 1],
    );
  });

  it('uses Telegram retry_after when scheduling a retry', async () => {
    query
      .mockResolvedValueOnce({
        rows: [{ id: 'message-2', recipient: '12345', text: 'Try again.', attempts: 0 }],
      })
      .mockResolvedValueOnce({ rowCount: 1 });
    const error = Object.assign(new Error('Too many requests'), {
      error_code: 429,
      parameters: { retry_after: 17 },
    });
    const sendMessage = vi.fn().mockRejectedValue(error);

    await drainOutbox({ sendMessage });

    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('"nextAttemptAt"'),
      ['message-2', 1, 'Too many requests', 17],
    );
  });

  it('marks permanent Telegram failures as FAILED without retrying', async () => {
    query
      .mockResolvedValueOnce({
        rows: [{ id: 'message-3', recipient: '12345', text: 'Do not retry.', attempts: 0 }],
      })
      .mockResolvedValueOnce({ rowCount: 1 });
    const sendMessage = vi.fn().mockRejectedValue(
      Object.assign(new Error('Bot was blocked by the user'), { error_code: 403 }),
    );

    await drainOutbox({ sendMessage });

    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("status = 'FAILED'"),
      ['message-3', 1, 'Bot was blocked by the user'],
    );
  });

  it('retries an invalid bot token response instead of discarding the message', async () => {
    query
      .mockResolvedValueOnce({
        rows: [{ id: 'message-4', recipient: '12345', text: 'Retry after token repair.', attempts: 0 }],
      })
      .mockResolvedValueOnce({ rowCount: 1 });
    const sendMessage = vi.fn().mockRejectedValue(
      Object.assign(new Error('Not Found'), { error_code: 404 }),
    );

    await drainOutbox({ sendMessage });

    expect(query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('"nextAttemptAt"'),
      ['message-4', 1, 'Not Found', 5],
    );
  });

  it('does not call Telegram when no messages are due', async () => {
    query.mockResolvedValueOnce({ rows: [] });
    const sendMessage = vi.fn();

    await drainOutbox({ sendMessage });

    expect(sendMessage).not.toHaveBeenCalled();
    expect(query).toHaveBeenCalledTimes(1);
  });
});
