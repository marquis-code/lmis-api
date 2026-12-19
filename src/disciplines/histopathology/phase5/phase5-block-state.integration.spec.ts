import mongoose, { Types } from 'mongoose';
import { runWithTenant } from '../../../common/context/tenant-context';
import { BlockModelName, BlockSchema } from '../blocks/block.schema';
import { Phase5BlockStateService } from './phase5-block-state.service';

const uri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/histo_phase5_state?replicaSet=rs0&directConnection=true';

describe('Phase 5 block state CAS against real MongoDB', () => {
  let service: Phase5BlockStateService;
  let blockId: string;
  const labId = new Types.ObjectId();

  beforeAll(async () => {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    await mongoose.connection.dropDatabase();
    const model = mongoose.model(BlockModelName, BlockSchema);
    service = new Phase5BlockStateService(model as never);
    const block = await runWithTenant({ labId: labId.toString() }, () => model.create({
      caseId: new Types.ObjectId(), specimenId: new Types.ObjectId(), specimenSequence: 1, blockNumber: 1,
      label: 'A1', barcode: `STATE-${Date.now()}`, status: 'RECEIVED', version: 0,
    }));
    blockId = block._id.toString();
  });
  afterAll(async () => { await mongoose.disconnect(); });

  it('allows only one of two parallel transitions', async () => {
    const results = await Promise.allSettled([
      runWithTenant({ labId: labId.toString() }, () => service.transition(blockId, 'RECEIVED', 'GROSSED', 0)),
      runWithTenant({ labId: labId.toString() }, () => service.transition(blockId, 'RECEIVED', 'GROSSED', 0)),
    ]);
    expect(results.filter((row) => row.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((row) => row.status === 'rejected')).toHaveLength(1);
    expect((results.find((row) => row.status === 'rejected') as PromiseRejectedResult).reason.message).toContain('changed before');
  });
});
