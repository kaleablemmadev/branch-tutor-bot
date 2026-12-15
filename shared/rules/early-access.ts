// Early access: for the first 6 hours after an offer is posted, only tutors with early access can see it.
// A tutor has early access while they have at least one successful referral that has not yet been used.
// Each referral is one sequence. A sequence is used up when the referrer applies to an offer during its early window.
// These SQL fragments are used by the bot and by the web app (copied to src/lib/early-access.ts there). Keep them identical.

export const EARLY_ACCESS_HOURS = 6;

// True while the offer is still inside its early-access window.
export function offerInEarlyWindow(offerAlias: string): string {
    return `(${offerAlias}."postedAt" + interval '${EARLY_ACCESS_HOURS} hours' > now())`;
}

// True when the tutor (identified by a Telegram id expression, e.g. $1::bigint or s."telegramId") has an unused referral.
export function tutorHasEarlyAccess(telegramIdExpr: string): string {
    return `((SELECT count(*) FROM "Referral" r
              WHERE r."referrerTelegramId" = ${telegramIdExpr} AND r."usedByTelegramId" IS NOT NULL)
            - (SELECT count(*) FROM "OfferApplication" a
              JOIN "TelegramSubscriber" s2 ON s2.id = a."subscriberId"
              JOIN "TutoringOffer" t2 ON t2.id = a."offerId"
              WHERE s2."telegramId" = ${telegramIdExpr}
                AND a."appliedAt" < t2."postedAt" + interval '${EARLY_ACCESS_HOURS} hours')) > 0`;
}

// A tutor can see an offer if it is outside its early window, or they have early access.
export function canSeeOfferSql(offerAlias: string, telegramIdExpr: string): string {
    return `(NOT ${offerInEarlyWindow(offerAlias)} OR ${tutorHasEarlyAccess(telegramIdExpr)})`;
}
