// src/reminders.ts
// Two gentle, one-time reminders:
//  - Owners: one reminder when an application has waited 3 days with no decision.
//  - Quiet tutors: one nudge when a tutor hasn't applied in 7 days but new offers exist in their sub-city.
// Both respect the tutor's quiet hours (Nairobi time).

import { Bot } from 'grammy';
import { pool } from './db.js';

// True when the tutor's quiet window is active right now (Nairobi time). Alias is the subscriber table alias.
export function quietNowSql(alias: string): string {
    const h = `extract(hour from (now() AT TIME ZONE 'Africa/Nairobi'))`;
    const from = `${alias}."quietFromHour"`;
    const to = `${alias}."quietToHour"`;
    return `(${from} IS NOT NULL AND ${to} IS NOT NULL AND ${from} <> ${to} AND (
        CASE WHEN ${from} < ${to}
            THEN ${h} >= ${from} AND ${h} < ${to}
            ELSE ${h} >= ${from} OR ${h} < ${to}
        END))`;
}

export async function sendOwnerFollowUps(bot: Bot): Promise<void> {
    const { rows } = await pool.query<{ offerId: string; title: string; ownerTelegramId: string; pending: number }>(`
        SELECT t.id AS "offerId", t.title, o."telegramUserId"::text AS "ownerTelegramId", count(*)::int AS pending
        FROM "OfferApplication" a
        JOIN "TutoringOffer" t ON t.id = a."offerId"
        JOIN "Organization" o ON o.id = t."organizationId"
        WHERE a.status = 'PENDING'
          AND a."appliedAt" < now() - interval '3 days'
          AND a."ownerReminderAt" IS NULL
        GROUP BY t.id, t.title, o."telegramUserId"
        LIMIT 20
    `);

    for (const r of rows) {
        try {
            await bot.api.sendMessage(
                Number(r.ownerTelegramId),
                `${r.pending} tutor application${r.pending === 1 ? '' : 's'} for "${r.title}" ${r.pending === 1 ? 'has' : 'have'} waited 3 days or more. Review ${r.pending === 1 ? 'it' : 'them'} in the app or with /signups.`,
            );
            await pool.query(
                `UPDATE "OfferApplication" SET "ownerReminderAt" = now()
                 WHERE "offerId" = $1 AND status = 'PENDING' AND "ownerReminderAt" IS NULL`,
                [r.offerId],
            );
        } catch (err) {
            console.error(`Owner follow-up failed for offer ${r.offerId}:`, err);
        }
    }
}

let lastNudgeRun = 0;
const NUDGE_EVERY_MS = 30 * 60 * 1000;

export async function sendQuietTutorNudges(bot: Bot): Promise<void> {
    if (Date.now() - lastNudgeRun < NUDGE_EVERY_MS) return;
    lastNudgeRun = Date.now();

    const { rows } = await pool.query<{ id: string; telegramId: string; subCity: string; firstName: string | null }>(`
        SELECT s.id, s."telegramId"::text AS "telegramId", s."subCity", s."firstName"
        FROM "TelegramSubscriber" s
        WHERE s.status = 'ACTIVE'
          AND s."reminderSentAt" IS NULL
          AND s."subCity" IS NOT NULL
          AND s."createdAt" < now() - interval '7 days'
          AND NOT EXISTS (
            SELECT 1 FROM "OfferApplication" a
            WHERE a."subscriberId" = s.id AND a."appliedAt" > now() - interval '7 days'
          )
          AND EXISTS (
            SELECT 1 FROM "TutoringOffer" t
            JOIN "Organization" o ON o.id = t."organizationId"
            WHERE t.status = 'OPEN' AND t."subCity" = s."subCity"
              AND t."postedAt" > now() - interval '7 days'
              AND o.status IN ('ACTIVE', 'TRIAL')
          )
          AND NOT ${quietNowSql('s')}
        LIMIT 50
    `);

    for (const r of rows) {
        try {
            const name = r.firstName ? ` ${r.firstName}` : '';
            await bot.api.sendMessage(
                Number(r.telegramId),
                `Hi${name}, there are new offers in ${r.subCity} from the past week that you haven't applied to yet. Send /search to see them.`,
            );
            await pool.query(`UPDATE "TelegramSubscriber" SET "reminderSentAt" = now() WHERE id = $1`, [r.id]);
        } catch (err) {
            // A blocked bot or a failed send is skipped; the nudge is not retried.
            console.error(`Tutor nudge failed for ${r.telegramId}:`, err);
        }
    }
}
