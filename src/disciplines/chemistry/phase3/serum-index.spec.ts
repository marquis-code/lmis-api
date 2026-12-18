import { evaluateSerumIndices } from './serum-index';

const configs = [
  { analyteKey: 'potassium', serumIndexLimits: { hemolysisGrade: 1, action: 'BLOCK' as const } },
  { analyteKey: 'glucose', serumIndexLimits: { lipemiaGrade: 2, action: 'FLAG' as const } },
];

describe('serum index evaluation', () => {
  it('returns ALLOW when grades are within limits', () => {
    expect(evaluateSerumIndices(configs, { hemolysisGrade: 1, icterusGrade: 0, lipemiaGrade: 1 })).toEqual({
      action: 'ALLOW',
      reasons: [],
    });
  });

  it('uses the strictest configured action', () => {
    const result = evaluateSerumIndices(configs, { hemolysisGrade: 2, icterusGrade: 0, lipemiaGrade: 3 });
    expect(result.action).toBe('BLOCK');
    expect(result.reasons).toHaveLength(2);
  });

  it('flags a lipemic sample when only FLAG is configured', () => {
    expect(evaluateSerumIndices(configs, { hemolysisGrade: 0, icterusGrade: 0, lipemiaGrade: 3 }).action).toBe('FLAG');
  });
});
