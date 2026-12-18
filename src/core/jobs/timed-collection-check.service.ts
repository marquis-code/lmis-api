import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { runWithTenant } from '../../common/context/tenant-context';
import { LabModelName, type LabEntity } from '../labs/lab.schema';
import { TimedCollectionModelName } from '../../disciplines/chemistry/phase3/chemistry-phase3.schema';

@Injectable()
export class TimedCollectionCheckService {
  constructor(
    @InjectModel(LabModelName) private readonly labModel: Model<LabEntity>,
    @InjectModel(TimedCollectionModelName) private readonly timedModel: Model<any>,
  ) {}

  async runAllLabs(): Promise<number> {
    const labs = await this.labModel.find({ active: true }).select('_id').lean().exec();
    let marked = 0;
    for (const lab of labs) {
      const count = await runWithTenant({ labId: String(lab._id) }, async () => {
        const result = await this.timedModel
          .updateMany(
            {
              status: { $in: ['SCHEDULED', 'IN_PROGRESS', 'DUE'] },
              dueAt: { $ne: null, $lte: new Date() },
            },
            { $set: { status: 'OVERDUE' } },
          )
          .exec();
        return result.modifiedCount ?? 0;
      });
      marked += count;
    }
    return marked;
  }
}
