import { resolveCriticalCallbackAnalyte } from './critical-callback';

const values = [
  { analyteKey: 'sodium', value: 145, unit: 'mmol/L', flag: 'NORMAL' as const, critical: false, referenceText: null },
  { analyteKey: 'potassium', value: 7.2, unit: 'mmol/L', flag: 'CRITICAL_HIGH' as const, critical: true, referenceText: null },
  { analyteKey: 'calcium', value: 1.2, unit: 'mmol/L', flag: 'CRITICAL_LOW' as const, critical: true, referenceText: null },
];

describe('critical callback analyte resolution', () => {
  it('auto-selects a single critical value', () => {
    expect(resolveCriticalCallbackAnalyte([values[0]!, values[1]!])).toMatchObject({
      analyteKey: 'potassium',
    });
  });

  it('requires an explicit analyte when several values are critical', () => {
    expect(() => resolveCriticalCallbackAnalyte(values)).toThrow(
      'Specify which critical analyte this call-back concerns.',
    );
  });

  it('accepts an explicitly selected critical value', () => {
    expect(resolveCriticalCallbackAnalyte(values, 'calcium')).toMatchObject({
      analyteKey: 'calcium',
    });
  });

  it('rejects a non-critical analyte', () => {
    expect(() => resolveCriticalCallbackAnalyte(values, 'sodium')).toThrow(
      'The selected analyte is not a critical value on this result.',
    );
  });

  it('rejects a result with no critical value', () => {
    expect(() => resolveCriticalCallbackAnalyte([values[0]!])).toThrow(
      'This result has no critical value.',
    );
  });
});
