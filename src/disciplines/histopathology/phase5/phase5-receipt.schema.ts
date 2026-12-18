import { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../../common/database/schema-options';
import { tenantPlugin } from '../../../common/database/tenant.plugin';

export const HistopathologyReceiptModelName = 'HistopathologyReceipt';
export const HistopathologyReceiptSchema = new Schema(
  {
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true, index: true },
    specimenId: { type: Schema.Types.ObjectId, ref: 'Specimen', required: true, index: true },
    clinicalHistory: { type: String, default: null },
    specimenType: { type: String, default: null },
    site: { type: String, default: null },
    fixativeType: { type: String, default: null },
    fixativeVolumeMl: { type: Number, default: null },
    tissueVolumeMl: { type: Number, default: null },
    tissueToFixativeRatio: { type: Number, default: null },
    collectionAt: { type: Date, default: null },
    devascularisationAt: { type: Date, default: null },
    intoFixativeAt: { type: Date, default: null },
    fixationEndedAt: { type: Date, default: null },
    receivedAt: { type: Date, default: Date.now },
    coldIschaemiaMinutes: { type: Number, default: null },
    fixationHours: { type: Number, default: null },
    containerCount: { type: Number, default: 1 },
    receivedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    noFixativeAlert: { type: Boolean, default: false },
    wrongFixativeAlert: { type: Boolean, default: false },
    largeSpecimenSlicingPrompt: { type: Boolean, default: false },
    flags: { type: [String], default: [] },
    policyId: { type: Schema.Types.ObjectId, ref: 'HistopathologyConfig', default: null },
    policyVersion: { type: Number, default: null },
    notes: { type: String, default: null },
  },
  baseSchemaOptions('histopathology_receipts'),
);
HistopathologyReceiptSchema.plugin(tenantPlugin);
HistopathologyReceiptSchema.index({ labId: 1, caseId: 1, createdAt: -1 });
HistopathologyReceiptSchema.index({ labId: 1, specimenId: 1, createdAt: -1 });
