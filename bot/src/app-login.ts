// src/app-login.ts
// Sign-in for the Branch Tutor web app.
// The app opens t.me/<bot>?start=login_<token>. The user taps Confirm here, and the app then
// finds the confirmed token and signs the user in. Tokens are single-use and expire after 5 minutes.

import { Bot, InlineKeyboard, type Context } from 'grammy';
import { createHash } from 'node:crypto';
import { pool } from './db.js';

const TOKEN_PREFIX = 'login_';
const CALLBACK_PREFIX = 'applogin:yes:';

export function hashLoginToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}

export function registerAppLoginHandlers(bot: Bot) {
    // /start login_<token> from the web app. Other /start payloads fall through to the existing handlers.
    bot.command('start', async (ctx: Context, next) => {
        const payload = (ctx.match ?? '').toString().trim();
        if (!payload.startsWith(TOKEN_PREFIX)) return next();

        const token = payload.slice(TOKEN_PREFIX.length);
        if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) {
            return ctx.reply('This sign-in link is not valid. Start sign-in again from the Branch Tutor app.');
        }

        const { rows } = await pool.query(
            `SELECT 1 FROM "AppLoginToken"
             WHERE "tokenHash" = $1 AND "expiresAt" > now()
               AND "confirmedAt" IS NULL AND "usedAt" IS NULL`,
            [hashLoginToken(token)],
        );
        if (rows.length === 0) {
            return ctx.reply('This sign-in link has expired or was already used. Start sign-in again from the Branch Tutor app.');
        }

        const keyboard = new InlineKeyboard()
            .text('Yes, sign me in', `${CALLBACK_PREFIX}${token}`)
            .row()
            .text('Cancel', 'applogin:no');
        return ctx.reply('Sign in to the Branch Tutor app as this Telegram account?', { reply_markup: keyboard });
    });

    bot.callbackQuery(/^applogin:yes:(.+)$/, async (ctx) => {
        const token = ctx.match[1];
        if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) {
            return ctx.answerCallbackQuery({ text: 'This link is not valid.', show_alert: true });
        }

        const { rowCount } = await pool.query(
            `UPDATE "AppLoginToken"
             SET "telegramId" = $2, "confirmedAt" = now()
             WHERE "tokenHash" = $1 AND "expiresAt" > now()
               AND "confirmedAt" IS NULL AND "usedAt" IS NULL`,
            [hashLoginToken(token), ctx.from.id],
        );

        if (!rowCount) {
            return ctx.answerCallbackQuery({ text: 'This link has expired. Start again from the app.', show_alert: true });
        }

        await ctx.answerCallbackQuery({ text: 'Signed in.' });
        await ctx.editMessageText('You are signed in. Return to the Branch Tutor app.');
        // Tells the user what this chat is for, so alerts from the app registration are not a surprise.
        await ctx.reply(
            'Your Branch Tutor alerts and updates come to this chat. Send /menu to see your options.'
        );
    });

    bot.callbackQuery('applogin:no', async (ctx) => {
        await ctx.answerCallbackQuery({ text: 'Cancelled.' });
        await ctx.editMessageText('Sign-in cancelled.');
    });
}
