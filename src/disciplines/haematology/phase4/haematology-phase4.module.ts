import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BloodBankController, HaematologyPhase4Controller } from './haematology-phase4.controller';
import { HaematologyPhase4Service } from './haematology-phase4.service';
import { BloodBankService } from './blood-bank.service';
import { hm, bb } from './haematology-phase4.schema';
import { PatientModelName, PatientSchema } from '../../../core/patients/patient.schema';
import { RetentionPolicyModelName, RetentionPolicySchema } from './retention.schema';
import { RetentionService } from './retention.service';
import { RetentionController } from './retention.controller';

@Module({
  imports: [
    MongooseModule.forFeature(
      [
        ...[...Object.values(hm), ...Object.values(bb)].map((entry) => ({
          name: entry.name,
          schema: entry.schema,
        })),
        { name: PatientModelName, schema: PatientSchema },
        { name: RetentionPolicyModelName, schema: RetentionPolicySchema },
      ],
    ),
  ],
  controllers: [HaematologyPhase4Controller, BloodBankController, RetentionController],
  providers: [HaematologyPhase4Service, BloodBankService, RetentionService],
  exports: [HaematologyPhase4Service, BloodBankService],
})
export class HaematologyPhase4Module {}
