import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { HistopathologyConfigModelName, HistopathologyConfigSchema } from './phase5-config.schema';
import { Phase5ConfigController } from './phase5-config.controller';
import { Phase5ConfigService } from './phase5-config.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: HistopathologyConfigModelName, schema: HistopathologyConfigSchema }])],
  controllers: [Phase5ConfigController],
  providers: [Phase5ConfigService],
  exports: [Phase5ConfigService],
})
export class Phase5ConfigModule {}
