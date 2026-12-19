import { Schema, Types } from 'mongoose';
import { DISCIPLINES, ROLES, type Discipline, type Role } from '@lims/shared';
import { baseSchemaOptions } from '../../common/database/schema-options';
import { tenantPlugin } from '../../common/database/tenant.plugin';

export const UserModelName = 'User';

export interface UserEntity {
  _id: Types.ObjectId;
  labId: Types.ObjectId;
  name: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  pinHash?: string | null;
  role: Role;
  subspecialties: string[];
  disciplines: Discipline[];
  active: boolean;
  refreshTokenHash: string | null;
  mustChangePassword: boolean;
  invitationTokenHash: string | null;
  invitationExpiresAt: Date | null;
  lastLoginAt: Date | null;
  signOutFailedAttempts?: number;
  signOutLockedUntil?: Date | null;
  signOutLastFailedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = new Schema<UserEntity>(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 160 },
    phone: { type: String, default: null, maxlength: 40 },
    passwordHash: { type: String, required: true, select: false },
    pinHash: { type: String, default: null, select: false },
    role: { type: String, enum: ROLES, required: true },
    subspecialties: { type: [String], default: [] },
    disciplines: {
      type: [{ type: String, enum: DISCIPLINES }],
      default: [],
    },
    active: { type: Boolean, default: true },
    refreshTokenHash: { type: String, default: null, select: false },
    mustChangePassword: { type: Boolean, default: false },
    invitationTokenHash: { type: String, default: null, select: false },
    invitationExpiresAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    signOutFailedAttempts: { type: Number, default: 0 },
    signOutLockedUntil: { type: Date, default: null },
    signOutLastFailedAt: { type: Date, default: null },
  },
  baseSchemaOptions('users'),
);

UserSchema.plugin(tenantPlugin);
UserSchema.index({ labId: 1, email: 1 }, { unique: true });
UserSchema.index({ labId: 1, role: 1, active: 1 });
