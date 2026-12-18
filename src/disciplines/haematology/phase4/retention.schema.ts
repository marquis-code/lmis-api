import { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../../common/database/schema-options';
import { tenantPlugin } from '../../../common/database/tenant.plugin';

export const RetentionPolicyModelName = 'RetentionPolicy';
export const RetentionPolicySchema = new Schema(
  {
    recordClass: { type: String, required: true },
    minimumYears: { type: Number, default: null },
    indefinite: { type: Boolean, default: false },
    legalBasis: { type: String, default: null },
    version: { type: Number, required: true, default: 1 },
    status: { type: String, enum: ['DRAFT', 'ACTIVE', 'RETIRED'], default: 'DRAFT' },
    changeReason: { type: String, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
  },
  baseSchemaOptions('retention_policies'),
);
RetentionPolicySchema.plugin(tenantPlugin);
RetentionPolicySchema.index({ labId: 1, recordClass: 1, version: -1 });
