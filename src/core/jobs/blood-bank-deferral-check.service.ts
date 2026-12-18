import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { runWithTenant } from '../../common/context/tenant-context';
import { LabModelName, type LabEntity } from '../labs/lab.schema';
import { bb } from '../../disciplines/haematology/phase4/haematology-phase4.schema';

@Injectable()
export class BloodBankDeferralCheckService {
  constructor(
    @InjectModel(LabModelName) private readonly labModel: Model<LabEntity>,
    @InjectModel(bb.donor.name) private readonly donorModel: Model<any>,
    @InjectModel(bb.deferral.name) private readonly deferralModel: Model<any>,
  ) {}

  async runAllLabs(): Promise<number> {
    const labs = await this.labModel.find({ active: true }).select('_id').lean().exec();
    let reactivated = 0;
    for (const lab of labs) {
      const count = await runWithTenant({ labId: String(lab._id) }, async () => {
        const donors = await this.donorModel.find({ status: 'DEFERRED' }).exec();
        let changed = 0;
        for (const donor of donors) {
          const deferrals = await this.deferralModel.find({ donorId: donor._id }).exec();
          const active = deferrals.some((row: any) =>
            row.permanent || !row.toAt || new Date(row.toAt).getTime() >= Date.now(),
          );
          if (!active) {
            donor.status = 'ACTIVE';
            await donor.save();
            changed += 1;
          }
        }
        return changed;
      });
      reactivated += count;
    }
    return reactivated;
  }
}
