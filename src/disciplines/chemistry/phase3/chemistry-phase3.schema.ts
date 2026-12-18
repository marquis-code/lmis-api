import { Schema, Types } from 'mongoose';
import { baseSchemaOptions } from '../../../common/database/schema-options';
import { tenantPlugin } from '../../../common/database/tenant.plugin';

function collection(name: string) {
  return baseSchemaOptions(name);
}

export interface ChemistryTestConfigEntity {
  _id: Types.ObjectId;
  labId: Types.ObjectId;
  testCode: string;
  testVersionId: string | null;
  version: number;
  active: boolean;
  effectiveFrom: Date | null;
  approvedBy: Types.ObjectId | null;
  approvedAt: Date | null;
  analyteConfigs: Array<Record<string, unknown>>;
  createdAt: Date;
  updatedAt: Date;
}
export const ChemistryTestConfigModelName = 'ChemistryTestConfig';
export const ChemistryTestConfigSchema = new Schema<ChemistryTestConfigEntity>(
  {
    testCode: { type: String, required: true, uppercase: true, trim: true, index: true },
    testVersionId: { type: String, default: null },
    version: { type: Number, required: true, default: 1 },
    active: { type: Boolean, default: true },
    effectiveFrom: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    analyteConfigs: { type: [Object], default: [] },
  },
  collection('chemistry_test_configs'),
);
ChemistryTestConfigSchema.plugin(tenantPlugin);
ChemistryTestConfigSchema.index({ labId: 1, testCode: 1, version: -1 });
ChemistryTestConfigSchema.index({ labId: 1, testCode: 1, active: 1 });

export const ChemistryTestConfigVersionModelName = 'ChemistryTestConfigVersion';
export const ChemistryTestConfigVersionSchema = new Schema(
  {
    testCode: { type: String, required: true, uppercase: true },
    version: { type: Number, required: true },
    snapshot: { type: Object, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  collection('chemistry_test_config_versions'),
);
ChemistryTestConfigVersionSchema.plugin(tenantPlugin);
ChemistryTestConfigVersionSchema.index({ labId: 1, testCode: 1, version: -1 });

export const ChemistryInterferenceModelName = 'ChemistryInterference';
export const ChemistryInterferenceSchema = new Schema(
  {
    specimenId: { type: Schema.Types.ObjectId, ref: 'Specimen', required: true, index: true },
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', default: null },
    analyzerProfileId: { type: String, default: null },
    hemolysis: { type: Number, default: 0 },
    icterus: { type: Number, default: 0 },
    lipemia: { type: Number, default: 0 },
    hemolysisGrade: { type: Number, default: 0 },
    icterusGrade: { type: Number, default: 0 },
    lipemiaGrade: { type: Number, default: 0 },
    blockedTestCodes: { type: [String], default: [] },
    flaggedTestCodes: { type: [String], default: [] },
    source: { type: String, default: 'MANUAL' },
    rawMessageId: { type: String, default: null },
    observedAt: { type: Date, default: Date.now },
    notes: { type: String, default: null },
  },
  collection('chemistry_interferences'),
);
ChemistryInterferenceSchema.plugin(tenantPlugin);
ChemistryInterferenceSchema.index({ labId: 1, specimenId: 1, observedAt: -1 });

export const ChemistryDilutionModelName = 'ChemistryDilution';
export const ChemistryDilutionSchema = new Schema(
  {
    resultId: { type: Schema.Types.ObjectId, ref: 'ResultSet', required: true, index: true },
    testCode: { type: String, required: true, uppercase: true },
    analyteKey: { type: String, required: true },
    originalValue: { type: Schema.Types.Mixed, default: null },
    originalUnit: { type: String, default: null },
    linearityHigh: { type: Number, default: null },
    dilutionFactor: { type: Number, required: true },
    dilutionMax: { type: Number, default: null },
    rerunValue: { type: Schema.Types.Mixed, default: null },
    correctedValue: { type: Schema.Types.Mixed, default: null },
    status: { type: String, enum: ['REQUESTED', 'RUNNING', 'COMPLETED', 'CANCELLED'], default: 'REQUESTED' },
    reason: { type: String, default: null },
    ruleVersionId: { type: String, default: null },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    performedAt: { type: Date, default: null },
  },
  collection('chemistry_dilutions'),
);
ChemistryDilutionSchema.plugin(tenantPlugin);

export const ChemistryRerunModelName = 'ChemistryRerun';
export const ChemistryRerunSchema = new Schema(
  {
    resultId: { type: Schema.Types.ObjectId, ref: 'ResultSet', required: true, index: true },
    testCode: { type: String, required: true, uppercase: true },
    analyteKey: { type: String, required: true },
    originalValue: { type: Schema.Types.Mixed, default: null },
    repeatValue: { type: Schema.Types.Mixed, default: null },
    reason: { type: String, enum: ['LINEARITY', 'QC_FAILURE', 'INTERFERENCE', 'REPEAT_REQUEST'], default: 'REPEAT_REQUEST' },
    status: { type: String, enum: ['REQUESTED', 'RUNNING', 'COMPLETED', 'CANCELLED'], default: 'REQUESTED' },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    performedAt: { type: Date, default: null },
  },
  collection('chemistry_reruns'),
);
ChemistryRerunSchema.plugin(tenantPlugin);

export const ChemistryReflexLinkModelName = 'ChemistryReflexLink';
export const ChemistryReflexLinkSchema = new Schema(
  {
    parentTestRequestId: { type: Schema.Types.ObjectId, ref: 'TestRequest', required: true },
    reflexTestRequestId: { type: Schema.Types.ObjectId, ref: 'TestRequest', required: true },
    triggerTestCode: { type: String, required: true },
    triggerAnalyteKey: { type: String, default: null },
    triggerValue: { type: Schema.Types.Mixed, default: null },
    ruleId: { type: Schema.Types.ObjectId, ref: 'Rule', default: null },
    ruleVersion: { type: Number, default: null },
    reason: { type: String, default: null },
    status: { type: String, enum: ['CREATED', 'CANCELLED'], default: 'CREATED' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  collection('chemistry_reflex_links'),
);
ChemistryReflexLinkSchema.plugin(tenantPlugin);
ChemistryReflexLinkSchema.index({ labId: 1, parentTestRequestId: 1 });

export const ChemistryEqaModelName = 'ChemistryEqa';
export const ChemistryEqaSchema = new Schema(
  {
    program: { type: String, required: true },
    provider: { type: String, default: null },
    cycle: { type: String, required: true },
    testCode: { type: String, required: true, uppercase: true },
    analyteKey: { type: String, required: true },
    material: { type: String, default: null },
    sampleName: { type: String, default: null },
    targetValue: { type: Number, default: null },
    targetSd: { type: Number, default: null },
    reportedValue: { type: Number, default: null },
    zScore: { type: Number, default: null },
    status: { type: String, enum: ['PENDING', 'SUBMITTED', 'ACCEPTED', 'WARNING', 'FAILED'], default: 'PENDING' },
    submittedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    submittedAt: { type: Date, default: null },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    notes: { type: String, default: null },
  },
  collection('chemistry_eqas'),
);
ChemistryEqaSchema.plugin(tenantPlugin);

export const ChemistryReagentLotChangeModelName = 'ChemistryReagentLotChange';
export const ChemistryReagentLotChangeSchema = new Schema(
  {
    testCode: { type: String, required: true, uppercase: true },
    analyteKey: { type: String, default: null },
    previousLotId: { type: Schema.Types.ObjectId, ref: 'InventoryLot', default: null },
    newLotId: { type: Schema.Types.ObjectId, ref: 'InventoryLot', default: null },
    effectiveAt: { type: Date, default: Date.now },
    verificationMethod: { type: String, default: null },
    verificationResult: { type: String, default: null },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    notes: { type: String, default: null },
  },
  collection('chemistry_reagent_lot_changes'),
);
ChemistryReagentLotChangeSchema.plugin(tenantPlugin);

export const UrinalysisImportModelName = 'UrinalysisImport';
export const UrinalysisImportSchema = new Schema(
  {
    profileId: { type: String, default: null },
    deviceName: { type: String, default: null },
    fileFormat: { type: String, enum: ['CSV', 'XML', 'JSON', 'POCT1_A', 'MANUAL'], default: 'MANUAL' },
    rawPayload: { type: String, default: null },
    rowCount: { type: Number, default: 0 },
    importedCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    status: { type: String, enum: ['PENDING', 'COMPLETED', 'FAILED'], default: 'COMPLETED' },
    errors: { type: [String], default: [] },
    importedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  collection('chemistry_urinalysis_imports'),
);
UrinalysisImportSchema.plugin(tenantPlugin);

export const UrinalysisReportModelName = 'UrinalysisReport';
export const UrinalysisReportSchema = new Schema(
  {
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', required: true, index: true },
    specimenId: { type: Schema.Types.ObjectId, ref: 'Specimen', required: true },
    resultId: { type: Schema.Types.ObjectId, ref: 'ResultSet', default: null },
    method: { type: String, enum: ['DIPSTICK', 'MICROSCOPY', 'BOTH', 'POCT'], default: 'BOTH' },
    source: { type: String, enum: ['MANUAL', 'IMPORT', 'GATEWAY'], default: 'MANUAL' },
    dipstick: { type: [Object], default: [] },
    microscopy: { type: Object, default: null },
    rawImportId: { type: Schema.Types.ObjectId, ref: UrinalysisImportModelName, default: null },
    enteredBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    verifiedAt: { type: Date, default: null },
    releaseStatus: { type: String, default: 'DRAFT' },
  },
  collection('chemistry_urinalysis_reports'),
);
UrinalysisReportSchema.plugin(tenantPlugin);

export const PoctDeviceModelName = 'PoctDevice';
export const PoctDeviceSchema = new Schema(
  {
    name: { type: String, required: true },
    manufacturer: { type: String, default: null },
    model: { type: String, default: null },
    serialNumber: { type: String, default: null },
    location: { type: String, default: null },
    connectionType: { type: String, enum: ['FILE', 'POCT1_A', 'MANUAL'], default: 'FILE' },
    lastSyncAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
  },
  collection('chemistry_poct_devices'),
);
PoctDeviceSchema.plugin(tenantPlugin);

export const PoctImportModelName = 'PoctImport';
export const PoctImportSchema = new Schema(
  {
    deviceId: { type: Schema.Types.ObjectId, ref: PoctDeviceModelName, required: true },
    caseId: { type: Schema.Types.ObjectId, ref: 'Case', default: null },
    patientId: { type: Schema.Types.ObjectId, ref: 'Patient', default: null },
    sourceFormat: { type: String, enum: ['FILE', 'POCT1_A', 'MANUAL'], default: 'FILE' },
    rawPayload: { type: String, default: null },
    status: { type: String, enum: ['PENDING', 'COMPLETED', 'FAILED'], default: 'COMPLETED' },
    importedCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
    errors: { type: [String], default: [] },
    importedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  collection('chemistry_poct_imports'),
);
PoctImportSchema.plugin(tenantPlugin);

export const TimedCollectionModelName = 'TimedCollection';
export const TimedCollectionSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Case', default: null },
    testRequestId: { type: Schema.Types.ObjectId, ref: 'TestRequest', default: null },
    type: { type: String, enum: ['24_HOUR_URINE', 'OGTT', 'OTHER'], required: true },
    protocolVersion: { type: String, default: '1' },
    startedAt: { type: Date, default: null },
    dueAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    status: { type: String, enum: ['SCHEDULED', 'IN_PROGRESS', 'DUE', 'COMPLETED', 'OVERDUE', 'CANCELLED'], default: 'SCHEDULED' },
    specimenId: { type: Schema.Types.ObjectId, ref: 'Specimen', default: null },
    reminderOffsetsMinutes: { type: [Number], default: [] },
    notes: { type: String, default: null },
  },
  collection('chemistry_timed_collections'),
);
TimedCollectionSchema.plugin(tenantPlugin);

export const TimedCollectionEventModelName = 'TimedCollectionEvent';
export const TimedCollectionEventSchema = new Schema(
  {
    collectionId: { type: Schema.Types.ObjectId, ref: TimedCollectionModelName, required: true },
    eventType: { type: String, enum: ['STARTED', 'SPECIMEN_RECEIVED', 'DOSE_GIVEN', 'TIMED_SAMPLE', 'COMPLETED', 'MISSED', 'CANCELLED'], required: true },
    eventAt: { type: Date, default: Date.now },
    scheduledAt: { type: Date, default: null },
    varianceMinutes: { type: Number, default: null },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: null },
  },
  collection('chemistry_timed_collection_events'),
);
TimedCollectionEventSchema.plugin(tenantPlugin);

export const AnalyzerRouteModelName = 'AnalyzerRoute';
export const AnalyzerRouteSchema = new Schema(
  {
    primaryProfileId: { type: String, required: true },
    backupProfileId: { type: String, required: true },
    testCodes: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    effectiveFrom: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  collection('chemistry_analyzer_routes'),
);
AnalyzerRouteSchema.plugin(tenantPlugin);

export const AnalyzerOutageModelName = 'AnalyzerOutage';
export const AnalyzerOutageSchema = new Schema(
  {
    profileId: { type: String, required: true },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
    reason: { type: String, default: null },
    status: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN' },
    resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: null },
  },
  collection('chemistry_analyzer_outages'),
);
AnalyzerOutageSchema.plugin(tenantPlugin);
