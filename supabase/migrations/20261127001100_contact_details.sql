-- =============================================================================
-- Migration 11: Contact details read from institutions' own websites
-- -----------------------------------------------------------------------------
--   * email_source: 'source' (the imported dataset) or 'website' (read from the
--     institution's homepage or contact page by the website check).
--   * Institutions still missing a phone or an email are queued for a fresh
--     website check, which now also reads plain-text phone numbers and emails.
-- =============================================================================

alter table edu.schools
  add column email_source text check (email_source in ('source', 'website'));

-- Existing emails came from the imported datasets.
update edu.schools set email_source = 'source' where email is not null and email_source is null;

-- Revisit institutions that still lack a phone or an email.
update edu.schools
set website_checked_at = null
where (phone is null or email is null)
  and website_checked_at is not null;
