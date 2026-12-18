import { Phase5GrossingService } from './phase5-grossing.service';

function model(overrides: Record<string, unknown> = {}) {
  return {
    findById: jest.fn(),
    create: jest.fn(),
    countDocuments: jest.fn(),
    insertMany: jest.fn(),
    ...overrides,
  };
}

const template = {
  _id: '507f1f77bcf86cd799439001', code: 'BREAST_LUMPECTOMY', name: 'Breast lumpectomy', specimenType: 'Breast lumpectomy',
  version: 1, status: 'ACTIVE', requiredFields: ['specimenType', 'grossDescription'],
  cassetteKey: 'A1: tumour; A2: margin', specialHandling: ['INKING', 'DECALCIFICATION'],
  blockLabelSuggestions: ['A1', 'A2'], blockCountSuggestion: 2, photoRequired: true,
};

describe('Phase5GrossingService', () => {
  it('creates a record with a stored template version, suggestions, overrides, tasks and audit', async () => {
    const templateModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(template) }) });
    const recordModel = model({ create: jest.fn().mockImplementation((value) => Promise.resolve({ ...value, _id: '507f1f77bcf86cd799439002' })) });
    const taskModel = model({ insertMany: jest.fn().mockResolvedValue([]) });
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new Phase5GrossingService(templateModel as never, recordModel as never, model() as never, taskModel as never, model() as never, model() as never, model() as never, audit as never);
    const result = await service.createRecord({ templateId: '507f1f77bcf86cd799439001', caseId: '507f1f77bcf86cd799439011', specimenId: '507f1f77bcf86cd799439012', data: { specimenType: 'Breast lumpectomy' }, grossDescription: 'Gross text', blockLabels: ['B1', 'B2', 'B3'], blockCount: 3 }, '507f1f77bcf86cd799439003');
    expect(result.templateVersion).toBe(1);
    expect(result.blockLabels).toEqual(['B1', 'B2', 'B3']);
    expect(result.blockCount).toBe(3);
    expect(result.specialHandlingTasks).toEqual([{ type: 'INKING', status: 'PENDING' }, { type: 'DECALCIFICATION', status: 'PENDING' }]);
    expect(taskModel.insertMany).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'CREATE' }));
  });

  it('editing a template creates a new version rather than mutating the old one', async () => {
    const current = { ...template, toObject: () => ({ ...template }) };
    const templateModel = model({
      findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(current) }),
      countDocuments: jest.fn().mockResolvedValue(1),
      create: jest.fn().mockImplementation((value) => Promise.resolve(value)),
    });
    const service = new Phase5GrossingService(templateModel as never, model() as never, model() as never, model() as never, model() as never, model() as never, model() as never, { record: jest.fn() } as never);
    const next = await service.updateTemplate('507f1f77bcf86cd799439001', { cassetteKey: 'A1: new' }, '507f1f77bcf86cd799439004');
    expect(next.version).toBe(2);
    expect(next.status).toBe('DRAFT');
    expect((current as any).updatedAt).toBeUndefined();
  });

  it('stores dictation attribution and review attribution', async () => {
    const record = { _id: '507f1f77bcf86cd799439002', dictation: {}, save: jest.fn().mockResolvedValue(undefined) };
    const recordModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(record) }) });
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new Phase5GrossingService(model() as never, recordModel as never, model() as never, model() as never, model() as never, model() as never, model() as never, audit as never);
    await service.setDictation('507f1f77bcf86cd799439002', { transcript: 'Two cores.' }, '507f1f77bcf86cd799439005');
    expect((record.dictation as any).dictatedBy.toString()).toBe('507f1f77bcf86cd799439005');
    expect((record.dictation as any).transcript).toBe('Two cores.');
    await service.reviewDictation('507f1f77bcf86cd799439002', {}, '507f1f77bcf86cd799439006');
    expect((record.dictation as any).reviewedBy.toString()).toBe('507f1f77bcf86cd799439006');
    expect(audit.record).toHaveBeenCalledTimes(2);
  });

  it('creates blocks on completion and queues cassette labels', async () => {
    const record = {
      _id: '507f1f77bcf86cd799439002', status: 'DRAFT', caseId: 'case-1', specimenId: 'specimen-1',
      templateSnapshot: { requiredFields: ['specimenType'], measurementSchema: null, photoRequired: false },
      data: { specimenType: 'Breast lumpectomy' }, grossDescription: 'Gross text', blockLabels: ['B1', 'B2'], blockCount: 2,
      blockIds: [], images: [], save: jest.fn().mockResolvedValue(undefined),
    };
    const blocks = { gross: jest.fn().mockResolvedValue([{ id: '507f1f77bcf86cd799439021', label: 'B1', barcode: 'BL1' }, { id: '507f1f77bcf86cd799439022', label: 'B2', barcode: 'BL2' }]) };
    const labelQueue = model({ insertMany: jest.fn().mockResolvedValue([]) });
    const editModel = model({ insertMany: jest.fn().mockResolvedValue([]) });
    const recordModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(record) }) });
    const service = new Phase5GrossingService(model() as never, recordModel as never, model() as never, model() as never, editModel as never, labelQueue as never, blocks as never, { record: jest.fn() } as never) as any;
    await service.completeRecord('507f1f77bcf86cd799439002', {}, '507f1f77bcf86cd799439003');
    expect(blocks.gross).toHaveBeenCalledWith(expect.objectContaining({ blockLabels: ['B1', 'B2'], blockCount: 2 }));
    expect(labelQueue.insertMany).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ label: 'B1', status: 'PENDING' }), expect.objectContaining({ label: 'B2', status: 'PENDING' })]));
  });

  it('blocks completion when a template requires a photo', async () => {
    const record = { _id: '507f1f77bcf86cd799439002', status: 'DRAFT', templateSnapshot: { requiredFields: [], photoRequired: true }, data: {}, images: [], blockLabels: [], save: jest.fn() };
    const recordModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(record) }) });
    const service = new Phase5GrossingService(model() as never, recordModel as never, model() as never, model() as never, model() as never, model() as never, model() as never, { record: jest.fn() } as never);
    await expect(service.completeRecord('507f1f77bcf86cd799439002', {}, '507f1f77bcf86cd799439003')).rejects.toThrow('requires at least one photo');
  });

  it('locks gross records after sign-out', async () => {
    const record = { _id: '507f1f77bcf86cd799439002', status: 'COMPLETE', signedOutAt: new Date(), save: jest.fn() };
    const recordModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(record) }) });
    const service = new Phase5GrossingService(model() as never, recordModel as never, model() as never, model() as never, model() as never, model() as never, model() as never, { record: jest.fn() } as never);
    await expect(service.updateRecord('507f1f77bcf86cd799439002', { grossDescription: 'Change' }, '507f1f77bcf86cd799439003')).rejects.toThrow('locked');
  });

  it('records per-field edit history', async () => {
    const record = { _id: '507f1f77bcf86cd799439002', status: 'DRAFT', grossDescription: 'Old', data: {}, blockLabels: [], blockCount: 1, save: jest.fn().mockResolvedValue(undefined) };
    const editModel = model({ insertMany: jest.fn().mockResolvedValue([]) });
    const recordModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(record) }) });
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new Phase5GrossingService(model() as never, recordModel as never, model() as never, model() as never, editModel as never, model() as never, model() as never, audit as never);
    await service.updateRecord('507f1f77bcf86cd799439002', { grossDescription: 'New' }, '507f1f77bcf86cd799439003');
    expect(editModel.insertMany).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ field: 'grossDescription', oldValue: 'Old', newValue: 'New' })]));
  });

  it('attaches a photo to the gross record in the owning tenant', async () => {
    const record = { _id: '507f1f77bcf86cd799439002', images: [], save: jest.fn().mockResolvedValue(undefined) };
    const recordModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(record) }) });
    const photoModel = model({ create: jest.fn().mockImplementation((value) => Promise.resolve({ ...value, _id: 'photo-1' })) });
    const service = new Phase5GrossingService(model() as never, recordModel as never, photoModel as never, model() as never, model() as never, model() as never, model() as never, { record: jest.fn() } as never);
    const photo = await service.attachPhoto('507f1f77bcf86cd799439002', { storageKey: 'tenant-a/gross/photo-1.png', caption: 'Cut surface' }, '507f1f77bcf86cd799439003');
    expect(photo.storageKey).toBe('tenant-a/gross/photo-1.png');
    expect(record.images).toHaveLength(1);
  });

  it('does not attach a photo when the record is not visible in the current tenant scope', async () => {
    const recordModel = model({ findById: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }) });
    const service = new Phase5GrossingService(model() as never, recordModel as never, model() as never, model() as never, model() as never, model() as never, model() as never, { record: jest.fn() } as never);
    await expect(service.attachPhoto('507f1f77bcf86cd799439002', { storageKey: 'x' }, '507f1f77bcf86cd799439003')).rejects.toThrow('Gross record not found');
  });
});
