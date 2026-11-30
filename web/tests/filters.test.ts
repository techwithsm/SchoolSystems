import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filtersToHref, hasAnyFilter, parseFilters } from '../src/lib/directory';

describe('parseFilters', () => {
  it('keeps valid filters and drops invalid ones', () => {
    const f = parseFilters({ q: '  IIT  Bombay ', country: 'in', state: 'IN-MH', type: 'higher_ed_university', page: '3', sel: 'not-a-uuid' });
    assert.equal(f.q, 'IIT Bombay');
    assert.equal(f.country, 'IN');
    assert.equal(f.state, 'IN-MH');
    assert.equal(f.page, 3);
    assert.equal(f.sel, '');
    assert.equal(f.sort, 'relevance'); // a name query sorts by best match
  });

  it('rejects a state from another country', () => {
    assert.equal(parseFilters({ country: 'US', state: 'IN-MH' }).state, '');
  });

  it('strips characters that have meaning in filters', () => {
    assert.equal(parseFilters({ q: 'a%b_c*(d)' }).q, 'a b c d');
  });

  it('parses years and swaps a reversed range', () => {
    const f = parseFilters({ from: '2000', to: '1950' });
    assert.equal(f.yearFrom, 1950);
    assert.equal(f.yearTo, 2000);
    assert.equal(parseFilters({ from: '99' }).yearFrom, null);
  });

  it('accepts a distance only with a location and from the allowed list', () => {
    assert.equal(parseFilters({ km: '25' }).radius, null);
    assert.equal(parseFilters({ near: '18.52,73.85', km: '25' }).radius, 25);
    assert.equal(parseFilters({ near: '18.52,73.85', km: '33' }).radius, null);
  });

  it('validates the map area', () => {
    assert.deepEqual(parseFilters({ area: '10,70,20,80' }).area, { s: 10, w: 70, n: 20, e: 80 });
    assert.equal(parseFilters({ area: '20,70,10,80' }).area, null); // south above north
    assert.equal(parseFilters({ area: 'x' }).area, null);
  });

  it('treats the website checkbox as a filter', () => {
    assert.equal(parseFilters({ web: '1' }).web, true);
    assert.equal(hasAnyFilter(parseFilters({ web: '1' })), true);
    assert.equal(hasAnyFilter(parseFilters({})), false);
  });
});

describe('filtersToHref', () => {
  it('round-trips through the URL and omits defaults', () => {
    const href = filtersToHref(parseFilters({ country: 'IN', type: 'higher_ed_college', web: '1', from: '1990', page: '1' }));
    assert.equal(href, '/search?country=IN&type=higher_ed_college&web=1&from=1990');
    const back = parseFilters(Object.fromEntries(new URL(href, 'http://x').searchParams));
    assert.equal(back.country, 'IN');
    assert.equal(back.web, true);
    assert.equal(back.yearFrom, 1990);
  });

  it('applies overrides', () => {
    const f = parseFilters({ country: 'IN', state: 'IN-MH' });
    assert.equal(filtersToHref(f, { state: '' }), '/search?country=IN');
    assert.equal(filtersToHref(f, { page: 2 }), '/search?country=IN&state=IN-MH&page=2');
  });
});
