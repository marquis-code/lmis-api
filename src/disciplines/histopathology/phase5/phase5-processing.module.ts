import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BlockModelName, BlockSchema } from '../blocks/block.schema';
import { Phase5BlockStateService } from './phase5-block-state.service';
import { ProcessingRunModelName, ProcessingRunSchema, EmbeddingEventModelName, EmbeddingEventSchema } from './phase5-processing.schema';
import { Phase5ProcessingController } from './phase5-processing.controller';
import { Phase5ProcessingService } from './phase5-processing.service';

@Module({
  imports: [MongooseModule.forFeature([
    { name: ProcessingRunModelName, schema: ProcessingRunSchema },
    { name: EmbeddingEventModelName, schema: EmbeddingEventSchema },
    { name: BlockModelName, schema: BlockSchema },
  ])],
  controllers: [Phase5ProcessingController],
  providers: [Phase5ProcessingService, Phase5BlockStateService],
  exports: [Phase5ProcessingService],
})
export class Phase5ProcessingModule {}
