import { Schema, Types } from 'mongoose';
import { baseSchemaOptions } from '../../common/database/schema-options';
import { tenantPlugin } from '../../common/database/tenant.plugin';

export const BillingAccountModelName = 'BillingAccount';

export interface BillingAccountEntity {
  _id: Types.ObjectId;
  labId: Types.ObjectId;
  type: 'HMO' | 'CORPORATE';
  name: string;
  code: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  creditLimit: number | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const BillingAccountSchema = new Schema<BillingAccountEntity>(
  {
    type: { type: String, enum: ['HMO', 'CORPORATE'], required: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    code: { type: String, required: true, trim: true, uppercase: true, maxlength: 60 },
    contactName: { type: String, default: null, maxlength: 160 },
    email: { type: String, default: null, maxlength: 160 },
    phone: { type: String, default: null, maxlength: 40 },
    address: { type: String, default: null, maxlength: 500 },
    creditLimit: { type: Number, default: null, min: 0 },
    active: { type: Boolean, default: true },
  },
  baseSchemaOptions('billing_accounts'),
);
BillingAccountSchema.plugin(tenantPlugin);
BillingAccountSchema.index({ labId: 1, code: 1 }, { unique: true });
BillingAccountSchema.index({ labId: 1, type: 1, active: 1 });
