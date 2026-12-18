import { Schema, Types } from 'mongoose';
import {
  LATERALITIES,
  PHYSICAL_STATES,
  type Laterality,
  type PhysicalState,
  type Station,
} from '@lims/shared';
import { baseSchemaOptions } from '../../common/database/schema-options';
import { tenantPlugin } from '../../common/database/tenant.plugin';

export const SpecimenModelName = 'Specimen';
export const SpecimenStorageEventModelName = 'SpecimenStorageEvent';

export interface SpecimenEntity {
  _id: Types.ObjectId;
  labId: Types.ObjectId;
  caseId: Types.ObjectId;
  sequence: number;
  label: string;
  barcode: string;
  specimenType: string;
  site: string;
  laterality: Laterality | null;
  description: string | null;
  ward: string | null;
  collectedAt: Date | null;
  receivedAt: Date;
  grossDescription: string | null;
  status: PhysicalState;
  currentStation: Station | null;
  rejectionReason: string | null;
  rejectionCode: string | null;
  storageLocation: string | null;
  retentionUntil: Date | null;
  disposedAt: Date | null;
  disposedBy: Types.ObjectId | null;
  disposalReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const SpecimenSchema = new Schema<SpecimenEntity>(
  {
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
    sequence: { type: Number, required: true, min: 1 },
    label: { type: String, required: true, uppercase: true, trim: true },
    barcode: { type: String, required: true, uppercase: true, trim: true },
    specimenType: { type: String, required: true, trim: true, maxlength: 120 },
    site: { type: String, required: true, trim: true, maxlength: 200 },
    laterality: { type: String, enum: LATERALITIES, default: null },
    description: { type: String, default: null },
    ward: { type: String, trim: true, maxlength: 80, default: null },
    collectedAt: { type: Date, default: null },
    receivedAt: { type: Date, required: true, default: Date.now },
    grossDescription: { type: String, default: null },
    status: { type: String, enum: PHYSICAL_STATES, required: true, default: 'ACCESSIONED' },
    currentStation: { type: String, default: null },
    rejectionReason: { type: String, default: null },
    rejectionCode: { type: String, default: null },
    storageLocation: { type: String, default: null, maxlength: 200 },
    retentionUntil: { type: Date, default: null },
    disposedAt: { type: Date, default: null },
    disposedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    disposalReason: { type: String, default: null, maxlength: 500 },
  },
  baseSchemaOptions('specimens'),
);

SpecimenSchema.plugin(tenantPlugin);
SpecimenSchema.index({ labId: 1, barcode: 1 }, { unique: true });
SpecimenSchema.index({ labId: 1, caseId: 1, sequence: 1 });


export interface SpecimenStorageEventEntity {
  _id: Types.ObjectId;
  labId: Types.ObjectId;
  specimenId: Types.ObjectId;
  caseId: Types.ObjectId;
  type: 'STORED' | 'RETRIEVED' | 'MOVED' | 'DISPOSED';
  location: string | null;
  retentionUntil: Date | null;
  reason: string | null;
  actorId: Types.ObjectId | null;
  occurredAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export const SpecimenStorageEventSchema = new Schema<SpecimenStorageEventEntity>(
  {
    specimenId: { type: Schema.Types.ObjectId, ref: SpecimenModelName, required: true },
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true },
    type: { type: String, enum: ['STORED', 'RETRIEVED', 'MOVED', 'DISPOSED'], required: true },
    location: { type: String, default: null, maxlength: 200 },
    retentionUntil: { type: Date, default: null },
    reason: { type: String, default: null, maxlength: 500 },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    occurredAt: { type: Date, required: true, default: Date.now },
  },
  baseSchemaOptions('specimen_storage_events'),
);
SpecimenStorageEventSchema.plugin(tenantPlugin);
SpecimenStorageEventSchema.index({ labId: 1, specimenId: 1, occurredAt: -1 });
SpecimenStorageEventSchema.pre('updateOne', function (next) {
  next(new Error('Specimen storage events are append-only.'));
});
SpecimenStorageEventSchema.pre('findOneAndUpdate', function (next) {
  next(new Error('Specimen storage events are append-only.'));
});
SpecimenStorageEventSchema.pre('deleteOne', function (next) {
  next(new Error('Specimen storage events are append-only.'));
});
SpecimenStorageEventSchema.pre('deleteMany', function (next) {
  next(new Error('Specimen storage events are append-only.'));
});
