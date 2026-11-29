-- =============================================================================
-- Migration 13: Postal addresses read from institutions' own websites
-- -----------------------------------------------------------------------------
--   * address_source: 'website' when the website check filled the street
--     address, PIN/postal code, district or state from the institution's own
--     homepage or contact page (only fields the datasets left empty).
--     NULL = whatever is there came from the imported dataset.
--   * Indian institutions with a website but no state or no city/district are
--     queued for a fresh check so their address is read soon.
-- =============================================================================

alter table edu.schools
  add column if not exists address_source text check (address_source in ('source', 'website'));

update edu.schools
set website_checked_at = null
where country_iso2 = 'IN'
  and website is not null
  and website_checked_at is not null
  and (subdivision_code is null or (district is null and city is null));
