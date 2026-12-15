// Sends newly matching offers for tutors' saved searches. One notification per tutor/offer,
// even when an offer matches more than one saved search.
import { Bot } from 'grammy';
import { pool } from './db.js';
import { applyKeyboard } from './apply.js';
import { quietNowSql } from './reminders.js';
import { canSeeOfferSql } from '../../shared/rules/early-access.js';

type Match = {
  subscriberId: string;
  telegramId: string;
  offerId: string;
  title: string;
  subCity: string;
  monthlySalaryEtb: number;
  searchId: string;
  searchName: string;
};

export async function sendSavedSearchAlerts(bot: Bot): Promise<number> {
  const { rows } = await pool.query<Match>(`
    SELECT s.id AS "subscriberId", s."telegramId"::text AS "telegramId",
           t.id AS "offerId", t.title, t."subCity", t."monthlySalaryEtb",
           ss.id AS "searchId", ss.name AS "searchName"
    FROM "TutorSavedSearch" ss
    JOIN "TelegramSubscriber" s ON s.id = ss."subscriberId"
    JOIN "TutoringOffer" t ON t.status = 'OPEN'
    JOIN "Organization" o ON o.id = t."organizationId" AND o.status IN ('ACTIVE', 'TRIAL')
    WHERE ss."notificationsEnabled" = true
      AND s.status = 'ACTIVE'
      AND NOT ${quietNowSql('s')}
      AND NOT EXISTS (
        SELECT 1 FROM "NotificationPreference" p
        WHERE p."subscriberId" = s.id AND p.category = 'OFFER_ALERTS' AND p.enabled = false
      )
      AND (cardinality(ss.grades) = 0 OR t."gradeLevels" && ss.grades)
      AND (cardinality(ss.areas) = 0 OR t."subCity" = ANY(ss.areas))
      AND (ss.gender IS NULL OR t."preferredTutorGender" IS NULL
           OR t."preferredTutorGender" = 'ANY' OR t."preferredTutorGender" = ss.gender)
      AND (t."preferredTutorGender" IS NULL OR t."preferredTutorGender" = 'ANY'
           OR t."preferredTutorGender" = s.gender)
      AND (ss.query = '' OR concat_ws(' ', t.title, t."subCity", t.subject,
           array_to_string(t.subjects, ' '), array_to_string(t."gradeLevels", ' '), o.name)
           ILIKE '%' || ss.query || '%')
      AND ${canSeeOfferSql('t', 's."telegramId"')}
      AND NOT EXISTS (
        SELECT 1 FROM "SeferExclusion" x
        WHERE x."subscriberId" = s.id AND x."seferId" = t."seferId" AND x.kind = 'TOO_FAR'
      )
      AND NOT EXISTS (
        SELECT 1 FROM "TutorSavedSearchDelivery" d
        WHERE d."subscriberId" = s.id AND d."offerId" = t.id
      )
    ORDER BY t."postedAt" DESC
    LIMIT 100
  `);

  let sent = 0;
  for (const match of rows) {
    const claim = await pool.query(
      `INSERT INTO "TutorSavedSearchDelivery" ("subscriberId", "offerId", "searchId")
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING "offerId"`,
      [match.subscriberId, match.offerId, match.searchId],
    );
    if (!claim.rowCount) continue;
    try {
      await bot.api.sendMessage(
        match.telegramId,
        `A new offer matches your saved search "${match.searchName}":\n\n${match.title}\n${match.subCity} · ${Number(match.monthlySalaryEtb).toLocaleString()} ETB/month\n\nOpen the offer below to review and apply.`,
        { reply_markup: applyKeyboard(match.offerId) },
      );
      sent++;
    } catch (error) {
      // Remove the claim so a transient Telegram failure can be retried on the next cycle.
      await pool.query(
        `DELETE FROM "TutorSavedSearchDelivery" WHERE "subscriberId" = $1 AND "offerId" = $2`,
        [match.subscriberId, match.offerId],
      ).catch((dbError) => console.error('Could not release saved-search delivery claim:', dbError));
      console.error(`Saved-search alert failed for tutor ${match.telegramId} and offer ${match.offerId}:`, error);
    }
  }
  return sent;
}
