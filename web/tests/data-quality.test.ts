import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { yearSpread } from '../src/lib/indicators';
import { completeness, verificationLevel } from '../src/lib/provenance';
import { extractAddress, extractEmail, extractPhone } from '../src/lib/sync/contact-extract';
import { latestObservation } from '../src/lib/sync/sources/world-bank';

describe('latestObservation (World Bank)', () => {
  it('keeps the original year of a value repeated in later years', () => {
    // Mexico, SE.PRM.PRIV.ZS: the 2024 value repeated for 2025.
    const obs = latestObservation([
      { year: 2025, value: 10.1812295913696 },
      { year: 2024, value: 10.1812295913696 },
      { year: 2023, value: 9.83469009399414 },
    ]);
    assert.deepEqual(obs, { year: 2024, value: 10.1812295913696 });
  });

  it('uses the latest year when the value changed', () => {
    assert.deepEqual(
      latestObservation([
        { year: 2023, value: 9.7 },
        { year: 2022, value: 9.1 },
      ]),
      { year: 2023, value: 9.7 },
    );
  });

  it('skips empty years and handles no data', () => {
    assert.deepEqual(
      latestObservation([
        { year: 2025, value: null },
        { year: 2021, value: 5.4 },
      ]),
      { year: 2021, value: 5.4 },
    );
    assert.equal(latestObservation([{ year: 2025, value: null }]), null);
  });

  it('does not treat the same value in non-consecutive years as carried forward', () => {
    assert.deepEqual(
      latestObservation([
        { year: 2024, value: 8 },
        { year: 2020, value: 8 },
      ]),
      { year: 2024, value: 8 },
    );
  });
});

describe('verificationLevel', () => {
  it('only a reviewer makes a record officially verified', () => {
    assert.equal(verificationLevel({ verification_status: 'verified', sourceTypeCode: 'other', hasSource: true }), 'official_verified');
    assert.equal(verificationLevel({ verification_status: 'needs_verification', sourceTypeCode: 'ministry', hasSource: true }), 'source_verified');
  });
  it('labels community data and missing sources', () => {
    assert.equal(verificationLevel({ sourceTypeCode: 'other', hasSource: true }), 'community');
    assert.equal(verificationLevel({ hasSource: false }), 'unverified');
  });
  it('flags records whose website check failed', () => {
    assert.equal(verificationLevel({ sourceTypeCode: 'ministry', hasSource: true, websiteStatus: 'mismatch' }), 'needs_review');
  });
});

describe('completeness', () => {
  const base = { name: 'X College', school_type_code: 'higher_ed_college', country_iso2: 'IN' };
  it('a record with only the basics is far from complete', () => {
    assert.ok(completeness(base).percent < 40);
  });
  it('optional details alone cannot make a profile look complete', () => {
    const r = completeness({ ...base, phone: '+91 1', email: 'a@b.in', year_established: 1990 });
    assert.ok(r.percent < 60, `got ${r.percent}`);
    assert.ok(r.missing.includes('State / province'));
  });
  it('a full record is 100%', () => {
    const r = completeness({
      ...base,
      subdivision_code: 'IN-MH',
      city: 'Pune',
      address_line: 'Road 1',
      website: 'https://x.in',
      management_label: 'Private',
      phone: '+91 1',
      year_established: 1990,
    });
    assert.equal(r.percent, 100);
  });
});

describe('yearSpread', () => {
  it('warns only when years differ', () => {
    assert.equal(yearSpread([2022, 2022, null]), null);
    assert.match(yearSpread([2008, 2023, 2021]) ?? '', /2008–2023/);
  });
});

describe('contact extraction', () => {
  const subs = [
    { code: 'IN-MH', name: 'Maharashtra' },
    { code: 'IN-KA', name: 'Karnataka' },
  ];
  it('reads a labelled PIN code with district and state', () => {
    const a = extractAddress(
      '<p>Tatyasaheb Kore Institute of Engineering and Technology (TKIET).<br>A/p Warananagar, Pin.: 416113<br>Tal. Panhala, Dist. Kolhapur<br>Maharashtra.</p>',
      'IN',
      'Tatyasaheb Kore Institute of Engineering and Technology',
      subs,
    );
    assert.deepEqual(a, { address_line: 'A/p Warananagar, Tal. Panhala', postal_code: '416113', district: 'Kolhapur', subdivision_code: 'IN-MH' });
  });
  it('reads "Place - 410 210" after an address label, state from the PIN', () => {
    const a = extractAddress('<p>Address Plot No. 17, Sector 4, Kharghar, Navi Mumbai - 410 210 022-47120976</p>', 'IN', 'A C Patil College', subs);
    assert.equal(a?.postal_code, '410210');
    assert.equal(a?.subdivision_code, 'IN-MH');
    assert.equal(a?.address_line, 'Plot No. 17, Sector 4, Kharghar, Navi Mumbai');
  });
  it('ignores numbers that are not addresses', () => {
    assert.equal(extractAddress('<p>Fees Rs 410 210 per year, call 416113</p>', 'IN', 'X', subs), null);
    assert.equal(extractAddress('<p>Pin: 416113</p>', 'US', 'X', subs), null); // India only
  });
  it('keeps institutional emails only', () => {
    assert.equal(extractEmail('<a href="mailto:info@tkietwarana.ac.in">mail</a>', 'https://tkietwarana.ac.in/'), 'info@tkietwarana.ac.in');
    assert.equal(extractEmail('<p>rahul.sharma1987@gmail.com</p>', 'https://x.ac.in/'), null);
  });
  it('needs a contact word before a plain-text phone number', () => {
    assert.equal(extractPhone('<p>Call Us : (02328) 224012</p>', 'IN'), '+91 2328 224 012');
    assert.equal(extractPhone('<p>Founded 1983, 224012 students</p>', 'IN'), null);
  });
});
