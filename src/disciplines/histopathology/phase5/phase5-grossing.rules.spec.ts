import { buildSpecialHandlingTasks, buildTemplateSnapshot, missingGrossFields, validateMeasurements } from './phase5-grossing.rules';
import { SEED_GROSS_TEMPLATES } from './phase5-grossing.seed';

const template = {
  requiredFields: ['specimenType', 'cassetteKey', 'grossDescription'],
  cassetteKey: 'A1: tumour; A2: margin',
  blockLabelSuggestions: ['A1', 'A2'],
  blockCountSuggestion: 2,
  specialHandling: ['INKING', 'DECALCIFICATION', 'SERIAL_SECTIONING'],
};

describe('grossing module rules', () => {
  it('validates measurements as numbers with units', () => {
    const schema = { dimensions: [{ key: 'length', unit: 'mm' }], weight: { key: 'weight', unit: 'g' } };
    expect(validateMeasurements(schema, { measurements: { length: { value: '15', unit: 'mm' }, weight: { value: 30, unit: 'g' } } })).toContain('length: value must be a finite number');
    expect(validateMeasurements(schema, { measurements: { length: { value: 15, unit: 'cm' }, weight: { value: 30, unit: 'g' } } })).toContain('length: unit must be mm');
    expect(validateMeasurements(schema, { measurements: { length: { value: 15, unit: 'mm' }, weight: { value: 30, unit: 'g' } } })).toEqual([]);
  });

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
