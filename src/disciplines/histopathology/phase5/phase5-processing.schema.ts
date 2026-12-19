import { Schema } from 'mongoose';
import { baseSchemaOptions } from '../../../common/database/schema-options';
import { tenantPlugin } from '../../../common/database/tenant.plugin';

export const ProcessingRunModelName = 'HistopathologyProcessingRun';
export const ProcessingRunSchema = new Schema(
  {
    runCode: { type: String, required: true },
    blockIds: { type: [Schema.Types.ObjectId], default: [] },
    program: { type: Object, default: {} },
    reagentBatch: { type: Object, default: {} },
    operatorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: ['DRAFT', 'RUNNING', 'COMPLETE', 'ABORTED'], default: 'DRAFT' },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    version: { type: Number, default: 0 },
  },
  baseSchemaOptions('histopathology_processing_runs'),
);
ProcessingRunSchema.plugin(tenantPlugin);
ProcessingRunSchema.index({ labId: 1, runCode: 1 }, { unique: true });

export const EmbeddingEventModelName = 'HistopathologyEmbeddingEvent';
export const EmbeddingEventSchema = new Schema(
  {
    blockId: { type: Schema.Types.ObjectId, ref: 'Block', required: true },
    embeddedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    embeddedAt: { type: Date, required: true },
    station: { type: String, default: null },
    orientationNote: { type: String, default: null },
    processingRunId: { type: Schema.Types.ObjectId, ref: ProcessingRunModelName, default: null },
  },
  baseSchemaOptions('histopathology_embedding_events'),
);
EmbeddingEventSchema.plugin(tenantPlugin);
EmbeddingEventSchema.index({ labId: 1, blockId: 1, embeddedAt: -1 });
