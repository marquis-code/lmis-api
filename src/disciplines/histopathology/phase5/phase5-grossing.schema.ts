import { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../../common/database/schema-options';
import { tenantPlugin } from '../../../common/database/tenant.plugin';

export const GrossTemplateModelName = 'HistopathologyGrossTemplate';
export const GrossTemplateSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true },
    name: { type: String, required: true },
    specimenType: { type: String, required: true },
    version: { type: Number, required: true, default: 1 },
    status: { type: String, enum: ['DRAFT', 'ACTIVE', 'RETIRED'], default: 'DRAFT' },
    requiredFields: { type: [String], default: [] },
    picklists: { type: Object, default: {} },
    measurementSchema: { type: Object, default: null },
    cassetteKey: { type: String, default: null },
    photoRequired: { type: Boolean, default: false },
    specialHandling: { type: [String], default: [] },
    blockLabelSuggestions: { type: [String], default: [] },
    blockCountSuggestion: { type: Number, default: null },
    changeReason: { type: String, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    sourceReference: { type: String, default: null },
  },
  baseSchemaOptions('histopathology_gross_templates'),
);
GrossTemplateSchema.plugin(tenantPlugin);
GrossTemplateSchema.index({ labId: 1, code: 1, version: -1 });

export const GrossRecordModelName = 'HistopathologyGrossRecord';
export const GrossRecordSchema = new Schema(
  {
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true, index: true },
    specimenId: { type: Schema.Types.ObjectId, ref: 'Specimen', required: true, index: true },
    templateId: { type: Schema.Types.ObjectId, ref: GrossTemplateModelName, required: true },
    templateCode: { type: String, required: true },
    templateVersion: { type: Number, required: true },
    templateSnapshot: { type: Object, required: true },
    status: { type: String, enum: ['DRAFT', 'COMPLETE'], default: 'DRAFT' },
    data: { type: Object, default: {} },
    grossDescription: { type: String, default: null },
    suggestedBlockCount: { type: Number, default: null },
    suggestedBlockLabels: { type: [String], default: [] },
    blockCount: { type: Number, default: null },
    blockLabels: { type: [String], default: [] },
    specialHandlingTasks: { type: [Object], default: [] },
    dictation: {
      type: Object,
      default: {
        transcript: null,
        dictatedBy: null,
        dictatedAt: null,
        reviewedBy: null,
        reviewedAt: null,
      },
    },
    images: { type: [Object], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
    signedOutAt: { type: Date, default: null },
    signedOutBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    blockIds: { type: [Schema.Types.ObjectId], default: [] },
    addenda: { type: [Object], default: [] },
  },
  baseSchemaOptions('histopathology_gross_records'),
);
GrossRecordSchema.plugin(tenantPlugin);
GrossRecordSchema.index({ labId: 1, caseId: 1, specimenId: 1 });

export const GrossPhotoModelName = 'HistopathologyGrossPhoto';
export const GrossPhotoSchema = new Schema(
  {
    grossRecordId: { type: Schema.Types.ObjectId, ref: GrossRecordModelName, required: true, index: true },
    fileId: { type: String, default: null },
    storageKey: { type: String, required: true },
    caption: { type: String, default: null },
    mimeType: { type: String, default: null },
    checksum: { type: String, default: null },
    position: { type: Number, default: 0 },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  baseSchemaOptions('histopathology_gross_photos'),
);
GrossPhotoSchema.plugin(tenantPlugin);
GrossPhotoSchema.index({ labId: 1, grossRecordId: 1, position: 1 });

export const GrossTaskModelName = 'HistopathologyGrossTask';
export const GrossTaskSchema = new Schema(
  {
    grossRecordId: { type: Schema.Types.ObjectId, ref: GrossRecordModelName, required: true, index: true },
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
    specimenId: { type: Schema.Types.ObjectId, ref: 'Specimen', required: true },
    type: { type: String, enum: ['INKING', 'DECALCIFICATION', 'SERIAL_SECTIONING'], required: true },
    status: { type: String, enum: ['PENDING', 'COMPLETE'], default: 'PENDING' },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
    signedOutAt: { type: Date, default: null },
    signedOutBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    blockIds: { type: [Schema.Types.ObjectId], default: [] },
    addenda: { type: [Object], default: [] },
  },
  baseSchemaOptions('histopathology_gross_tasks'),
);
GrossTaskSchema.plugin(tenantPlugin);
GrossTaskSchema.index({ labId: 1, grossRecordId: 1, type: 1 });


export const GrossEditModelName = 'HistopathologyGrossEdit';
export const GrossEditSchema = new Schema(
  {
    grossRecordId: { type: Schema.Types.ObjectId, ref: GrossRecordModelName, required: true, index: true },
    action: { type: String, required: true },
    field: { type: String, required: true },
    oldValue: { type: Object, default: null },
    newValue: { type: Object, default: null },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    changedAt: { type: Date, default: Date.now },
  },
  baseSchemaOptions('histopathology_gross_edits'),
);
GrossEditSchema.plugin(tenantPlugin);
GrossEditSchema.index({ labId: 1, grossRecordId: 1, changedAt: -1 });

export const GrossLabelQueueModelName = 'HistopathologyGrossLabelQueue';
export const GrossLabelQueueSchema = new Schema(
  {
    grossRecordId: { type: Schema.Types.ObjectId, ref: GrossRecordModelName, required: true, index: true },
    blockId: { type: Schema.Types.ObjectId, ref: 'Block', required: true },
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
    label: { type: String, required: true },
    barcode: { type: String, default: null },
    status: { type: String, enum: ['PENDING', 'PRINTED', 'FAILED'], default: 'PENDING' },
    printedAt: { type: Date, default: null },
  },
  baseSchemaOptions('histopathology_gross_label_queue'),
);
GrossLabelQueueSchema.plugin(tenantPlugin);
GrossLabelQueueSchema.index({ labId: 1, status: 1, createdAt: 1 });
