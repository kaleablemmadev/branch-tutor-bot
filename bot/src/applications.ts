// src/applications.ts
// Sends the business owner a structured card for each new application (from the bot or the app),
// with Accept and Reject. Accept reveals both phone numbers. Reject tells the tutor.

import { Bot, InlineKeyboard, InputFile } from 'grammy';
import { pool } from './db.js';
import { readPrivateDocument } from './documents-blob.js';

const DECIDE_PREFIX = 'appdec:';

type PendingRow = {
    offerId: string;
    offerTitle: string;
    ownerTelegramId: string;
    tutorTelegramId: string;
    tutorName: string;
    tutorPhone: string | null;
    tutorSubCity: string | null;
    tutorGrades: string[];
    tutorGender: string | null;
    seferName: string | null;
    documents: string[];
    files: { kind: string; path: string; mime: string | null }[];
    appliedAt: Date;
};

const DOCUMENT_LABELS: Record<string, string> = {
    TRANSCRIPT_9_12: 'Transcript (grades 9–12)',
    MATRIC_8: '8th matric result',
    MATRIC_12: '12th matric result',
    PHOTO: 'Profile photo',
};

function cardText(r: PendingRow): string {
    const docs = r.documents.length
        ? r.documents.map((d) => `• ${DOCUMENT_LABELS[d] ?? d}`).join('\n')
        : 'No documents uploaded yet.';
    return [
        `New application for: ${r.offerTitle}`,
        '',
        `Name: ${r.tutorName}`,
        `Sub-city: ${r.tutorSubCity ?? 'Not set'}`,
        `Sefer: ${r.seferName ?? 'Not set'}`,
        `Grades: ${r.tutorGrades.join(', ') || 'Not set'}`,
        `Gender: ${r.tutorGender ?? 'Not set'}`,
        '',
        'Documents:',
        docs,
        '',
        'Accept to share phone numbers with both sides. Reject to decline.',
    ].join('\n');
}

function decideKeyboard(offerId: string, tutorTelegramId: string): InlineKeyboard {
    return new InlineKeyboard()
        .text('✅ Accept', `${DECIDE_PREFIX}a:${offerId}:${tutorTelegramId}`)
        .text('❌ Reject', `${DECIDE_PREFIX}r:${offerId}:${tutorTelegramId}`);
}

// Sends each new application to its owner once. Marked as notified only after a successful send.
export async function sendOwnerApplicationCards(bot: Bot): Promise<void> {
    const { rows } = await pool.query<PendingRow>(`
        SELECT t.id AS "offerId", t.title AS "offerTitle",
               o."telegramUserId"::text AS "ownerTelegramId",
               s."telegramId"::text AS "tutorTelegramId",
               COALESCE(s."firstName", 'Tutor') AS "tutorName",
               s."phoneNumber" AS "tutorPhone", s."subCity" AS "tutorSubCity",
               s.grades AS "tutorGrades", s.gender AS "tutorGender",
               sf.name AS "seferName",
               COALESCE((SELECT array_agg(d.kind ORDER BY d.kind) FROM "TutorDocument" d
                         WHERE d."subscriberId" = s.id AND d."deletedAt" IS NULL), '{}') AS documents,
               COALESCE((SELECT json_agg(json_build_object('kind', d.kind, 'path', d."blobPath", 'mime', d."mimeType"))
                         FROM "TutorDocument" d WHERE d."subscriberId" = s.id AND d."deletedAt" IS NULL), '[]') AS files,
               a."appliedAt"
        FROM "OfferApplication" a
        JOIN "TelegramSubscriber" s ON s.id = a."subscriberId"
        JOIN "TutoringOffer" t ON t.id = a."offerId"
        JOIN "Organization" o ON o.id = t."organizationId"
        LEFT JOIN "Sefer" sf ON sf.id = s."seferId"
        WHERE a."ownerNotifiedAt" IS NULL AND a.status = 'PENDING'
        ORDER BY a."appliedAt" ASC
        LIMIT 20
    `);

    for (const r of rows) {
        if (!r.ownerTelegramId) continue;
        try {
            await bot.api.sendMessage(r.ownerTelegramId, cardText(r), {
                reply_markup: decideKeyboard(r.offerId, r.tutorTelegramId),
            });
            // Attach the tutor's documents as files, in a fixed order, so the owner can check them.
            for (const f of [...r.files].sort((a, b) => a.kind.localeCompare(b.kind))) {
                const data = await readPrivateDocument(f.path);
                if (!data) continue;
                const name = `${DOCUMENT_LABELS[f.kind] ?? f.kind}`.replace(/[^\w ()-]/g, '') + (f.mime === 'image/png' ? '.png' : f.mime === 'image/webp' ? '.webp' : '.jpg');
                await bot.api.sendDocument(r.ownerTelegramId, new InputFile(data, name), { caption: `${r.tutorName}: ${DOCUMENT_LABELS[f.kind] ?? f.kind}` })
                    .catch((err) => console.error(`Could not attach ${f.kind} for offer ${r.offerId}:`, err));
            }
            await pool.query(
                `UPDATE "OfferApplication" SET "ownerNotifiedAt" = now()
                 WHERE "offerId" = $1 AND "subscriberId" = (SELECT id FROM "TelegramSubscriber" WHERE "telegramId" = $2)`,
                [r.offerId, Number(r.tutorTelegramId)],
            );
        } catch (err) {
            console.error(`Could not send application card for offer ${r.offerId}:`, err);
        }
    }
}

export function registerApplicationDecisionHandlers(bot: Bot): void {
    bot.callbackQuery(new RegExp(`^${DECIDE_PREFIX}(a|r):([^:]+):(\\d+)$`), async (ctx) => {
        const [, action, offerId, tutorIdText] = ctx.match as RegExpMatchArray;
        const tutorTelegramId = Number(tutorIdText);
        const ownerId = ctx.from.id;

        // Only the organization's owner can decide, and only while the application is still pending.
        const { rows } = await pool.query<{ tutorPhone: string | null; tutorChatId: string; tutorUsername: string | null; offerTitle: string; orgName: string }>(`
            UPDATE "OfferApplication" a
            SET status = $3, "decidedAt" = now(),
                "phoneRevealedAt" = CASE WHEN $3 = 'ACCEPTED' THEN now() ELSE NULL END
            FROM "TelegramSubscriber" s, "TutoringOffer" t, "Organization" o
            WHERE s.id = a."subscriberId" AND s."telegramId" = $2
              AND t.id = a."offerId" AND a."offerId" = $1
              AND o.id = t."organizationId" AND o."telegramUserId" = $4
              AND a.status = 'PENDING'
            RETURNING s."phoneNumber" AS "tutorPhone",
                      s."telegramId"::text AS "tutorChatId", s.username AS "tutorUsername",
                      t.title AS "offerTitle", o.name AS "orgName"
        `, [offerId, tutorTelegramId, action === 'a' ? 'ACCEPTED' : 'REJECTED', ownerId]);

        const done = rows[0];
        if (!done) {
            await ctx.answerCallbackQuery({ text: 'This application is already decided or not yours.' });
            return;
        }

        if (action === 'a') {
            const ownerContact = ctx.from.username ? `@${ctx.from.username}` : 'the agency (no username set)';
            const tutorContact = done.tutorPhone ?? (done.tutorUsername ? `@${done.tutorUsername}` : 'not shared');
            await ctx.editMessageText(
                `✅ Accepted. The tutor's phone number: ${tutorContact}`,
            ).catch(() => undefined);
            await bot.api.sendMessage(
                tutorTelegramId,
                `Good news! ${done.orgName} accepted your application for "${done.offerTitle}".\n\nAgency contact: ${ownerContact}`,
            ).catch((err) => console.error('Could not tell the tutor about acceptance:', err));
        } else {
            await ctx.editMessageText(`❌ Rejected the application for "${done.offerTitle}".`).catch(() => undefined);
            await bot.api.sendMessage(
                tutorTelegramId,
                `${done.orgName} did not accept your application for "${done.offerTitle}". Keep looking, more offers are posted every day.`,
            ).catch((err) => console.error('Could not tell the tutor about rejection:', err));
        }
        await ctx.answerCallbackQuery();
    });
}
