import { scoreDuplicate } from './patient-duplicate';
import type { Sex } from '@lims/shared';

const candidate = {
  mrn: 'LAG-000123',
  firstName: 'Adebayo',
  lastName: 'Ogunlesi',
  sex: 'MALE' as Sex,
  dateOfBirth: '1979-04-12T00:00:00.000Z',
  phone: '+234 803 123 4567',
  nationalId: null,
};

describe('patient duplicate scoring', () => {
  it('flags an exact MRN as the strongest match', () => {
    const result = scoreDuplicate({ mrn: 'lag-000123', firstName: 'Different' }, candidate);
    expect(result.score).toBeGreaterThanOrEqual(100);
    expect(result.reasons).toContain('MRN matches');
  });

  it('matches phone numbers written in different formats', () => {
    const result = scoreDuplicate({ phone: '08031234567' }, candidate);
    expect(result.reasons).toContain('Phone number matches');
    expect(result.score).toBeGreaterThanOrEqual(80);
  });

  it('requires demographic agreement for a confident name-only match', () => {
    const full = scoreDuplicate(
      { firstName: 'Adebayo', lastName: 'Ogunlesi', dateOfBirth: '1979-04-12', sex: 'MALE' },
      candidate,
    );
    const weak = scoreDuplicate({ firstName: 'Adebayo', lastName: 'Ogunlesi' }, candidate);
    expect(full.score).toBeGreaterThan(weak.score);
    expect(full.reasons).toContain('Last name, date of birth and sex match');
  });

  it('returns no match for unrelated demographics', () => {
    const result = scoreDuplicate(
      { firstName: 'Chinedu', lastName: 'Nwosu', dateOfBirth: '2001-01-01', sex: 'FEMALE' },
      candidate,
    );
    expect(result.score).toBe(0);
    expect(result.reasons).toHaveLength(0);
  });
});
