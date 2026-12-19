import { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../../common/database/schema-options';
import { tenantPlugin } from '../../../common/database/tenant.plugin';

export const HistopathologyConfigModelName = 'HistopathologyConfig';
export const HistopathologyConfigSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ['CHECKLIST', 'GROSS_TEMPLATE', 'CYTOLOGY_TEMPLATE', 'IHC_PANEL', 'IHC_SCORING_RULE', 'POLICY', 'STAGING_EDITION'],
      index: true,
    },
    code: { type: String, required: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true },
    source: { type: String, enum: ['ICCR', 'RCPATH', 'CAP_PLUGIN', 'INTERNAL'], default: 'INTERNAL' },
    datasetName: { type: String, default: null },
    datasetVersion: { type: String, default: null },
    publicationDate: { type: Date, default: null },
    edition: { type: String, default: null },
    schema: { type: Object, default: null },
    licence: { type: Object, default: null },
    licenceConfirmed: { type: Boolean, default: false },
    licenceConfirmedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    licenceConfirmedAt: { type: Date, default: null },
    version: { type: Number, required: true, default: 1 },
    status: { type: String, enum: ['DRAFT', 'ACTIVE', 'RETIRED'], default: 'DRAFT' },
    changeReason: { type: String, default: null },
    effectiveFrom: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    isSeed: { type: Boolean, default: false },
    stagingEdition: { type: String, enum: ['AJCC_8', 'UICC_8', 'UICC_9', null], default: null },
    stagingEditionExpected: { type: String, enum: ['AJCC_8', 'UICC_8', 'UICC_9', null], default: null },
    stagingEditionVerified: { type: Boolean, default: false },
    stagingEditionVerifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    stagingEditionVerifiedAt: { type: Date, default: null },
    stagingEditionConflictReason: { type: String, default: null },
  },
  baseSchemaOptions('histopathology_configs'),
);
HistopathologyConfigSchema.plugin(tenantPlugin);
HistopathologyConfigSchema.index({ labId: 1, type: 1, code: 1, version: -1 });
