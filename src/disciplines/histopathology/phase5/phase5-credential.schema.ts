import { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../../common/database/schema-options';
import { tenantPlugin } from '../../../common/database/tenant.plugin';

export const HistopathologyCredentialModelName = 'HistopathologyCredential';
export const HistopathologyCredentialSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    credentialType: { type: String, required: true },
    credentialNumber: { type: String, required: true },
    issuingBody: { type: String, default: null },
    expiresAt: { type: Date, required: true },
    competencyAssessedAt: { type: Date, default: null },
    competencyExpiresAt: { type: Date, required: true },
    active: { type: Boolean, default: true },
  },
  baseSchemaOptions('histopathology_credentials'),
);
HistopathologyCredentialSchema.plugin(tenantPlugin);
HistopathologyCredentialSchema.index({ labId: 1, userId: 1, active: 1 });
