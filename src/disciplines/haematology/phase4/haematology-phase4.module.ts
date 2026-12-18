import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BloodBankController, HaematologyPhase4Controller } from './haematology-phase4.controller';
import { HaematologyPhase4Service } from './haematology-phase4.service';
import { BloodBankService } from './blood-bank.service';
import { hm, bb } from './haematology-phase4.schema';

@Module({
  imports: [
    MongooseModule.forFeature(
      [...Object.values(hm), ...Object.values(bb)].map((entry) => ({
        name: entry.name,
        schema: entry.schema,
      })),
    ),
  ],
  controllers: [HaematologyPhase4Controller, BloodBankController],
  providers: [HaematologyPhase4Service, BloodBankService],
  exports: [HaematologyPhase4Service, BloodBankService],
})
export class HaematologyPhase4Module {}
