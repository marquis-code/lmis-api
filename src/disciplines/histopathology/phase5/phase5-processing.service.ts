import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { BlockModelName } from '../blocks/block.schema';
import { Phase5BlockStateService } from './phase5-block-state.service';
import { ProcessingRunModelName, EmbeddingEventModelName } from './phase5-processing.schema';

@Injectable()
export class Phase5ProcessingService {
  constructor(
    @InjectModel(ProcessingRunModelName) private readonly runModel: Model<any>,
    @InjectModel(EmbeddingEventModelName) private readonly embeddingModel: Model<any>,
    @InjectModel(BlockModelName) private readonly blockModel: Model<any>,
    private readonly blockState: Phase5BlockStateService,
  ) {}

  async create(body: Record<string, unknown>, userId: string | null) {
    const ids = Array.isArray(body.blockIds) ? body.blockIds.map(String) : [];
    if (ids.length === 0) throw new ConflictException('At least one block is required.');
    for (const id of ids) {
      const block = await this.blockModel.findById(id).exec();
      if (!block) throw new NotFoundException('Block not found.');
      if (block.status !== 'GROSSED') throw new ConflictException('Block must be GROSSED before processing.');
    }
    return this.runModel.create({ runCode: `PR-${Date.now()}`, blockIds: ids.map((id) => new Types.ObjectId(id)), program: body.program ?? {}, reagentBatch: body.reagentBatch ?? {}, operatorId: userId ? new Types.ObjectId(userId) : null, status: 'DRAFT', version: 0 });
  }

  async start(id: string) {
    const run = await this.runModel.findById(id).exec();
    if (!run) throw new NotFoundException('Processing run not found.');
    if (run.status !== 'DRAFT') throw new ConflictException('Processing run is not DRAFT.');
    for (const blockId of run.blockIds) {
      const block = await this.blockModel.findById(blockId).exec();
      if (!block) throw new NotFoundException('Block not found.');
      await this.blockState.transition(blockId.toString(), block.status, 'PROCESSING', block.version ?? 0);
    }
    run.status = 'RUNNING'; run.startedAt = new Date(); run.version += 1;
    await run.save();
    return run;
  }

  async complete(id: string) {
    const run = await this.runModel.findById(id).exec();
    if (!run) throw new NotFoundException('Processing run not found.');
    if (run.status !== 'RUNNING') throw new ConflictException('Processing run is not RUNNING.');
    for (const blockId of run.blockIds) {
      const block = await this.blockModel.findById(blockId).exec();
      if (!block) throw new NotFoundException('Block not found.');
      await this.blockState.transition(blockId.toString(), block.status, 'PROCESSED', block.version ?? 0);
    }
    run.status = 'COMPLETE'; run.completedAt = new Date(); run.version += 1;
    await run.save();
    return run;
  }

  async embed(blockId: string, body: Record<string, unknown>, userId: string | null) {
    const block = await this.blockModel.findById(blockId).exec();
    if (!block) throw new NotFoundException('Block not found.');
    const run = await this.runModel.findOne({ blockIds: block._id, status: 'COMPLETE' }).exec();
    if (!run) throw new ConflictException('A completed processing run is required before embedding.');
    const updated = await this.blockState.transition(blockId, block.status, 'EMBEDDED', block.version ?? 0);
    await this.embeddingModel.create({ blockId: block._id, embeddedBy: userId ? new Types.ObjectId(userId) : null, embeddedAt: new Date(), station: body.station ?? 'EMBEDDING', orientationNote: body.orientationNote ?? null, processingRunId: run._id });
    return updated;
  }
}
