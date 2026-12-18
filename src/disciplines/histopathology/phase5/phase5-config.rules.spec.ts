import { licenceActivationBlock, validateChecklistValues } from './phase5-config.rules';

const schema = {
  sections: [
    {
      code: 'TUMOUR',
      fields: [
        { code: 'tumour_size', required: true },
        { code: 'lymphovascular_invasion', required: true, naAllowed: true },
        { code: 'margin_status', required: true, cannotDetermineAllowed: true },
      ],
    },
  ],
};

describe('Phase 5 checklist configuration', () => {
  it('requires licence confirmation before activating ICCR/RCPath/CAP checklists', () => {
    expect(licenceActivationBlock({ type: 'CHECKLIST', source: 'ICCR', licenceConfirmed: false })).toContain('Licence');
    expect(licenceActivationBlock({ type: 'CHECKLIST', source: 'ICCR', licenceConfirmed: true })).toBeNull();
    expect(licenceActivationBlock({ type: 'GROSS_TEMPLATE', source: 'INTERNAL' })).toBeNull();
  });

  it('blocks sign-out when a required field is empty', () => {
    expect(validateChecklistValues(schema, { tumour_size: { value: 2.1 }, margin_status: { value: 'Clear' } }).missing).toEqual(['lymphovascular_invasion']);
  });

  it('allows not-applicable and cannot-be-determined with reasons', () => {
    const result = validateChecklistValues(schema, {
      tumour_size: { value: 2.1 },
      lymphovascular_invasion: { notApplicable: true, reason: 'Not assessed' },
      margin_status: { cannotBeDetermined: true, reason: 'Block not available' },
    });
    expect(result.valid).toBe(true);
  });

  it('requires a reason for not-applicable fields', () => {
    const result = validateChecklistValues(schema, {
      tumour_size: { value: 2.1 },
      lymphovascular_invasion: { notApplicable: true },
      margin_status: { value: 'Clear' },
    });
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain('reason is required');
  });
});
