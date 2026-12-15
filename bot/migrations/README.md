# Telegram bot database migrations

Apply migrations to the same PostgreSQL database used by the Telegram bot.

Before applying a migration, take a database backup. Apply each migration once, in filename order, and stop if PostgreSQL reports an error.

For the account audit/departure migration:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f bot/migrations/20261117_account_audit_and_departure.sql
```

Apply this migration **before deploying the bot code that reads or writes `auditRef` and `AuditEvent`**. The bot does not run schema migrations automatically at startup.

The migration adds opaque account references to the Telegram bot's parent, tutor-subscriber, and agency tables; creates an append-only audit table; and adds indexes. It does not alter the application website's separate `User` accounts.

For tutor saved offers, apply `20261215_saved_offers.sql` to the shared PostgreSQL database before deploying the web-app feature:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f bot/migrations/20261215_saved_offers.sql
```

The migration creates the `SavedOffer` join table with cascading foreign keys to tutor subscribers and tutoring offers. It is safe to run more than once.

For tutor saved searches in the web app, apply `20261215_tutor_saved_searches.sql` to the shared PostgreSQL database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f bot/migrations/20261215_tutor_saved_searches.sql
```

The migration creates the per-tutor saved-search table and index. It is safe to run more than once.

For the business applicant pipeline in the web app, apply `20261215_business_applicant_pipeline.sql` to the shared PostgreSQL database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f bot/migrations/20261215_business_applicant_pipeline.sql
```

This adds a separate `pipelineStage` column (NEW, REVIEWING, SHORTLISTED, ACCEPTED, REJECTED) and index. Existing bot-facing application `status` values remain unchanged; current accepted/rejected applications are backfilled.

For external tutor application links, apply `20261215_external_tutor_invites.sql` to the shared PostgreSQL database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f bot/migrations/20261215_external_tutor_invites.sql
```

Invitation URLs contain cryptographically random tokens; only SHA-256 token hashes are stored. Each invite permits one application, expires after the period chosen by the app, and can be revoked.

For owner-managed business team members, apply `20261215_organization_team_members.sql` to the shared PostgreSQL database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f bot/migrations/20261215_organization_team_members.sql
```

Each member uses their own Telegram-linked account. Owners can assign only the supported permissions and revoke access without sharing their own login.

For the durable Telegram outbox, apply `20261216_outbound_message_outbox.sql` to the shared PostgreSQL database before enabling web-app outbox delivery or deploying the bot worker that drains it:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f bot/migrations/20261216_outbound_message_outbox.sql
```

The migration creates the `OutboundMessage` queue and its pending-work index. The web app inserts committed notifications into this table; the bot worker claims due rows with `FOR UPDATE SKIP LOCKED`, sends them, and retries transient failures with bounded backoff. The migration is additive and safe to rerun. The concurrent index statement must be run outside an explicit transaction.
