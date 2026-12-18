import { buildSpecialHandlingTasks, buildTemplateSnapshot, missingGrossFields } from './phase5-grossing.rules';
import { SEED_GROSS_TEMPLATES } from './phase5-grossing.seed';

const template = {
  requiredFields: ['specimenType', 'cassetteKey', 'grossDescription'],
  cassetteKey: 'A1: tumour; A2: margin',
  blockLabelSuggestions: ['A1', 'A2'],
  blockCountSuggestion: 2,
  specialHandling: ['INKING', 'DECALCIFICATION', 'SERIAL_SECTIONING'],
};

describe('grossing module rules', () => {
  it('ships seeded gross templates with cassette keys', () => {
    expect(SEED_GROSS_TEMPLATES.length).toBeGreaterThan(15);
    expect(SEED_GROSS_TEMPLATES.every((template) => Boolean(template.cassetteKey))).toBe(true);
  });
  it('blocks completion when required fields are missing', () => {
    expect(missingGrossFields(template, { specimenType: 'Breast' }, '')).toEqual(['cassetteKey', 'grossDescription']);
  });

  it('allows completion when required fields are present', () => {
    expect(missingGrossFields(template, { specimenType: 'Breast', cassetteKey: 'A1' }, 'Fixed specimen.')).toEqual([]);
  });

  it('stores a template snapshot including versioned content', () => {
    const snapshot = buildTemplateSnapshot(template as never);
    expect(snapshot.cassetteKey).toBe('A1: tumour; A2: margin');
    expect(snapshot.blockLabelSuggestions).toEqual(['A1', 'A2']);
    expect(snapshot.blockCountSuggestion).toBe(2);
  });

  it('suggests labels without enforcing them and creates handling tasks', () => {
    expect(template.blockLabelSuggestions).toEqual(['A1', 'A2']);
    expect(buildSpecialHandlingTasks(template.specialHandling)).toEqual([
      { type: 'INKING', status: 'PENDING' },
      { type: 'DECALCIFICATION', status: 'PENDING' },
      { type: 'SERIAL_SECTIONING', status: 'PENDING' },
    ]);
    expect(buildSpecialHandlingTasks(['INKING', 'INKING'])).toEqual([{ type: 'INKING', status: 'PENDING' }]);
  });
});
