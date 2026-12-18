import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../../../core/audit/audit.module';
import { BlocksModule } from '../blocks/blocks.module';
import {
  GrossEditModelName, GrossEditSchema,
  GrossLabelQueueModelName, GrossLabelQueueSchema,
  GrossPhotoModelName, GrossPhotoSchema,
  GrossRecordModelName, GrossRecordSchema,
  GrossTaskModelName, GrossTaskSchema,
  GrossTemplateModelName, GrossTemplateSchema,
} from './phase5-grossing.schema';
import { Phase5GrossingController } from './phase5-grossing.controller';
import { Phase5GrossingService } from './phase5-grossing.service';

@Module({
  imports: [
    AuditModule,
    BlocksModule,
    MongooseModule.forFeature([
      { name: GrossTemplateModelName, schema: GrossTemplateSchema },
      { name: GrossRecordModelName, schema: GrossRecordSchema },
      { name: GrossPhotoModelName, schema: GrossPhotoSchema },
      { name: GrossTaskModelName, schema: GrossTaskSchema },
      { name: GrossEditModelName, schema: GrossEditSchema },
      { name: GrossLabelQueueModelName, schema: GrossLabelQueueSchema },
    ]),
  ],
  controllers: [Phase5GrossingController],
  providers: [Phase5GrossingService],
  exports: [Phase5GrossingService],
})
export class Phase5GrossingModule {}
