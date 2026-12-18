import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HistopathologyConfigModelName, HistopathologyConfigSchema } from './phase5-config.schema';
import { HistopathologyReceiptModelName, HistopathologyReceiptSchema } from './phase5-receipt.schema';
import { Phase5ReceiptController } from './phase5-receipt.controller';
import { Phase5ReceiptService } from './phase5-receipt.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: HistopathologyReceiptModelName, schema: HistopathologyReceiptSchema },
      { name: HistopathologyConfigModelName, schema: HistopathologyConfigSchema },
    ]),
  ],
  controllers: [Phase5ReceiptController],
  providers: [Phase5ReceiptService],
  exports: [Phase5ReceiptService],
})
export class Phase5ReceiptModule {}
