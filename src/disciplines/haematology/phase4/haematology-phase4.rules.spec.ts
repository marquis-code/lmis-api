import { calculateInr, deltaStatus, isAboCompatible, issueBlockReason, selectRange } from './haematology-phase4.rules';

describe('haematology Phase 4 rules', () => {
  it('selects age, sex and pregnancy bands', () => {
    const bands = [
      { low: 12, high: 15.5, sex: 'FEMALE', ageMinDays: 6570, ageMaxDays: 6570 },
      { low: 11, high: 14, pregnancyTrimester: 2 },
    ];
    expect(selectRange(bands, { ageDays: 6570, sex: 'FEMALE' })?.low).toBe(12);
    expect(selectRange(bands, { pregnancyTrimester: 2 })?.low).toBe(11);
  });

  it('calculates INR from PT, MNPT and ISI', () => {
    expect(calculateInr(18, 12, 1.1)).toBe(1.56);
    expect(calculateInr(18, 12, 0)).toBeNull();
  });

  it('holds results that exceed delta limits', () => {
    expect(deltaStatus(9.2, 13.9, { absoluteLimit: 2 })).toBe('HOLD');
    expect(deltaStatus(9.2, 9.5, { percentChangeLimit: 50 })).toBe('PASS');
  });

  it('checks ABO compatibility', () => {
    expect(isAboCompatible('O', 'A')).toBe(false);
    expect(isAboCompatible('A', 'O')).toBe(true);
    expect(isAboCompatible('AB', 'A')).toBe(true);
  });

  it('blocks issue for expired, incompatible or unconfirmed units', () => {
    const base = {
      unitStatus: 'AVAILABLE', effectiveExpiryAt: new Date('2030-01-01'), now: new Date('2026-01-01'),
      crossmatchResult: 'COMPATIBLE', crossmatchValidUntil: new Date('2027-01-01'), antibodyScreenPositive: false,
      crossmatchMethod: 'IS', aboCompatible: true, twoPersonConfirmed: true, emergencyRelease: false,
    };
    expect(issueBlockReason(base)).toBeNull();
    expect(issueBlockReason({ ...base, effectiveExpiryAt: new Date('2025-01-01') })).toContain('expired');
    expect(issueBlockReason({ ...base, aboCompatible: false })).toContain('ABO');
    expect(issueBlockReason({ ...base, twoPersonConfirmed: false })).toContain('Two-person');
  });
});
