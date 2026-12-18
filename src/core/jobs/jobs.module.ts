import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CaseModelName, CaseSchema } from '../cases/case.schema';
import { LabModelName, LabSchema } from '../labs/lab.schema';
import { InventoryModule } from '../../extensions/inventory/inventory.module';
import { NotificationModelName, NotificationSchema } from '../notifications/notification.schema';
import { NotificationsModule } from '../notifications/notifications.module';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { TatCheckService } from './tat-check.service';
import { TimedCollectionCheckService } from './timed-collection-check.service';
import { BloodBankDeferralCheckService } from './blood-bank-deferral-check.service';
import { bb } from '../../disciplines/haematology/phase4/haematology-phase4.schema';
import { TimedCollectionModelName, TimedCollectionSchema } from '../../disciplines/chemistry/phase3/chemistry-phase3.schema';

@Module({
  imports: [
    NotificationsModule,
    InventoryModule,
    MongooseModule.forFeature([
      { name: LabModelName, schema: LabSchema },
      { name: CaseModelName, schema: CaseSchema },
      { name: NotificationModelName, schema: NotificationSchema },
      { name: TimedCollectionModelName, schema: TimedCollectionSchema },
      { name: bb.donor.name, schema: bb.donor.schema },
      { name: bb.deferral.name, schema: bb.deferral.schema },
    ]),
  ],
  controllers: [JobsController],
  providers: [JobsService, TatCheckService, TimedCollectionCheckService, BloodBankDeferralCheckService],
  exports: [JobsService, TatCheckService],
})
export class JobsModule {}
