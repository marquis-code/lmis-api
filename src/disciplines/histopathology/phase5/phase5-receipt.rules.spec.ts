import { evaluateFixation } from './phase5-receipt.rules';

const policy = {
  acceptedFixatives: ['10% neutral buffered formalin'],
  breastColdIschaemiaMaxMinutes: 60,
  breastFixationMinHours: 6,
  breastFixationMaxHours: 72,
  minTissueToFixativeRatio: 10,
  largeSpecimenThresholdMl: 100,
};

describe('histopathology receipt and fixation flags', () => {
  it('flags breast cold ischaemia over 60 minutes', () => {
    const result = evaluateFixation(
      {
        specimenType: 'Breast lumpectomy',
        fixativeType: '10% neutral buffered formalin',
        fixativeVolumeMl: 200,
        tissueVolumeMl: 10,
        collectionAt: '2026-01-01T08:00:00Z',
        intoFixativeAt: '2026-01-01T09:10:00Z',
        fixationEndedAt: '2026-01-01T20:00:00Z',
      },
      policy,
    );
    expect(result.coldIschaemiaMinutes).toBe(70);
    expect(result.flags).toContain('BREAST_COLD_ISCHAEMIA_OVER_LIMIT');
  });

  it('flags breast fixation shorter than 6 hours and longer than 72 hours', () => {
    const base = {
      specimenType: 'Breast core',
      fixativeType: '10% neutral buffered formalin',
      fixativeVolumeMl: 100,
      tissueVolumeMl: 5,
      intoFixativeAt: '2026-01-01T09:00:00Z',
    };
    expect(evaluateFixation({ ...base, fixationEndedAt: '2026-01-01T14:00:00Z' }, policy).flags).toContain('BREAST_FIXATION_TOO_SHORT');
    expect(evaluateFixation({ ...base, fixationEndedAt: '2026-01-05T09:00:00Z' }, policy).flags).toContain('BREAST_FIXATION_TOO_LONG');
  });

  it('flags missing/wrong fixative and low tissue-to-formalin ratio', () => {
    expect(evaluateFixation({ specimenType: 'Breast', fixativeType: 'saline', fixativeVolumeMl: 0, tissueVolumeMl: 10 }, policy).flags).toEqual(
      expect.arrayContaining(['NO_FIXATIVE', 'WRONG_FIXATIVE']),
    );
    expect(evaluateFixation({ specimenType: 'Breast', fixativeType: 'saline', fixativeVolumeMl: 50, tissueVolumeMl: 10 }, policy).flags).toContain(
      'LOW_TISSUE_TO_FIXATIVE_RATIO',
    );
  });

  it('prompts slicing for large specimens', () => {
    expect(evaluateFixation({ specimenType: 'Breast mastectomy', fixativeType: '10% neutral buffered formalin', fixativeVolumeMl: 2000, tissueVolumeMl: 150 }, policy).largeSpecimenSlicingPrompt).toBe(true);
  });
});
