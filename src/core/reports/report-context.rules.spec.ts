import { contextDisplay, reportContextMissing } from './report-context.rules';

describe('report context rules', () => {
  it('blocks sign-out when checklist/staging/coding context is missing', () => {
    expect(reportContextMissing({})).toEqual(['checklist context', 'checklist version', 'staging edition', 'coding edition']);
  });

  it('allows a fully bound report', () => {
    expect(reportContextMissing({ contextBound: true, checklistVersion: 1, stagingEdition: 'AJCC_8', codingEdition: 'ICDO3_2' })).toEqual([]);
  });

  it('marks legacy reports for display only', () => {
    expect(contextDisplay({ contextBound: false })).toBe('Issued before checklist versioning');
    expect(contextDisplay({ contextBound: true })).toBeNull();
  });
});
