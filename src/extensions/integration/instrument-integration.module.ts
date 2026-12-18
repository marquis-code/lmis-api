import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CaseModelName, CaseSchema } from '../../core/cases/case.schema';
import { LabModelName, LabSchema } from '../../core/labs/lab.schema';
import { PatientModelName, PatientSchema } from '../../core/patients/patient.schema';
import { PatientsModule } from '../../core/patients/patients.module';
import { ResultSetModelName, ResultSetSchema } from '../../core/results/result.schema';
import { ResultsModule } from '../../core/results/results.module';
import { SpecimenModelName, SpecimenSchema } from '../../core/specimens/specimen.schema';
import { TestRequestModelName, TestRequestSchema } from '../../core/test-requests/test-request.schema';
import { UserModelName, UserSchema } from '../../core/users/user.schema';
import { InstrumentIntegrationController } from './instrument-integration.controller';
import { InstrumentIntegrationService } from './instrument-integration.service';

@Module({
  imports: [
    ResultsModule,
    PatientsModule,
    MongooseModule.forFeature([
      { name: LabModelName, schema: LabSchema },
      { name: SpecimenModelName, schema: SpecimenSchema },
      { name: CaseModelName, schema: CaseSchema },
      { name: PatientModelName, schema: PatientSchema },
      { name: TestRequestModelName, schema: TestRequestSchema },
      { name: UserModelName, schema: UserSchema },
      { name: ResultSetModelName, schema: ResultSetSchema },
    ]),
  ],
  controllers: [InstrumentIntegrationController],
  providers: [InstrumentIntegrationService],
})
export class InstrumentIntegrationModule {}
