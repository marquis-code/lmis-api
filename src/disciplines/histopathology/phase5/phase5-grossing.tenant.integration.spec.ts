import mongoose, { Types } from 'mongoose';
import { runWithTenant } from '../../../common/context/tenant-context';
import {
  GrossEditModelName, GrossEditSchema, GrossLabelQueueModelName, GrossLabelQueueSchema,
  GrossPhotoModelName, GrossPhotoSchema, GrossRecordModelName, GrossRecordSchema,
  GrossTaskModelName, GrossTaskSchema, GrossTemplateModelName, GrossTemplateSchema,
} from './phase5-grossing.schema';
import { Phase5GrossingService } from './phase5-grossing.service';

const uri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/histo_phase5_test';

describe('Phase 5 grossing tenant isolation against real MongoDB', () => {
  let service: Phase5GrossingService;
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const labA = new Types.ObjectId();
  const labB = new Types.ObjectId();
  let templateId: string;
  let recordId: string;

  beforeAll(async () => {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    await mongoose.connection.dropDatabase();
    const templateModel = mongoose.model(GrossTemplateModelName, GrossTemplateSchema);
    const recordModel = mongoose.model(GrossRecordModelName, GrossRecordSchema);
    const photoModel = mongoose.model(GrossPhotoModelName, GrossPhotoSchema);
    const taskModel = mongoose.model(GrossTaskModelName, GrossTaskSchema);
    const editModel = mongoose.model(GrossEditModelName, GrossEditSchema);
    const queueModel = mongoose.model(GrossLabelQueueModelName, GrossLabelQueueSchema);
    service = new Phase5GrossingService(templateModel as never, recordModel as never, photoModel as never, taskModel as never, editModel as never, queueModel as never, { gross: jest.fn() } as never, audit as never);
    await runWithTenant({ labId: labA.toString() }, () => service.seedTemplates('507f1f77bcf86cd799439003'));
    const template = await runWithTenant({ labId: labA.toString() }, () => service.createTemplate({ code: 'TENANT_TEST', name: 'Tenant test', specimenType: 'Test', requiredFields: [], cassetteKey: 'A1', status: 'DRAFT' }, '507f1f77bcf86cd799439003'));
    templateId = template._id.toString();
    await runWithTenant({ labId: labA.toString() }, () => service.approveTemplate(templateId, '507f1f77bcf86cd799439003'));
    const record = await runWithTenant({ labId: labA.toString() }, () => service.createRecord({ templateId, caseId: '507f1f77bcf86cd799439011', specimenId: '507f1f77bcf86cd799439012', data: {}, grossDescription: 'A gross description' }, '507f1f77bcf86cd799439003'));
    recordId = record._id.toString();
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it('cannot read a gross record from another tenant', async () => {
    await expect(runWithTenant({ labId: labB.toString() }, () => service.getRecord(recordId))).rejects.toThrow('Gross record not found');
  });

  it('cannot update a gross record from another tenant', async () => {
    await expect(runWithTenant({ labId: labB.toString() }, () => service.updateRecord(recordId, { grossDescription: 'Cross-tenant edit' }, '507f1f77bcf86cd799439003'))).rejects.toThrow('Gross record not found');
  });

  it('cannot attach a photo to another tenant gross record', async () => {
    await expect(runWithTenant({ labId: labB.toString() }, () => service.attachPhoto(recordId, { storageKey: 'other-tenant/photo.png' }, '507f1f77bcf86cd799439003'))).rejects.toThrow('Gross record not found');
  });
});
