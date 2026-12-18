import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { runWithTenant } from '../../common/context/tenant-context';
import { CaseModelName, type CaseEntity } from '../../core/cases/case.schema';
import { LabModelName, type LabEntity } from '../../core/labs/lab.schema';
import { PatientModelName, type PatientEntity } from '../../core/patients/patient.schema';
import { PatientsService } from '../../core/patients/patients.service';
import { ResultSetModelName, type ResultSetEntity } from '../../core/results/result.schema';
import { ResultsService } from '../../core/results/results.service';
import { SpecimenModelName, type SpecimenEntity } from '../../core/specimens/specimen.schema';
import { TestRequestModelName, type TestRequestEntity } from '../../core/test-requests/test-request.schema';
import { UserModelName, type UserEntity } from '../../core/users/user.schema';
import { IdempotencyService } from '../../common/idempotency/idempotency.service';

export interface IntegrationResultPayload {
  tenantId?: string;
  profileId: string;
  rawMessageId: string;
  idempotencyKey: string;
  instrumentTestCode?: string;
  limsTestCode: string;
  barcode: string | null;
  limsUserId?: string | null;
  observations: Array<{
    analyzerCode: string;
    limsAnalyteKey?: string;
    value: string;
    unit?: string | null;
  }>;
}

@Injectable()
export class InstrumentIntegrationService {
  constructor(
    @InjectModel(LabModelName) private readonly labModel: Model<LabEntity>,
    @InjectModel(SpecimenModelName) private readonly specimenModel: Model<SpecimenEntity>,
    @InjectModel(CaseModelName) private readonly caseModel: Model<CaseEntity>,
    @InjectModel(PatientModelName) private readonly patientModel: Model<PatientEntity>,
    @InjectModel(TestRequestModelName) private readonly requestModel: Model<TestRequestEntity>,
    @InjectModel(UserModelName) private readonly userModel: Model<UserEntity>,
    @InjectModel(ResultSetModelName) private readonly resultModel: Model<ResultSetEntity>,
    private readonly results: ResultsService,
    private readonly patients: PatientsService,
    private readonly idempotency: IdempotencyService,
  ) {}

  private async lab(labCode: string): Promise<LabEntity> {
    const lab = await this.labModel.findOne({ code: labCode.trim().toUpperCase(), active: true }).exec();
    if (!lab) throw new NotFoundException('Laboratory not found.');
    return lab;
  }

  async ordersByBarcode(labCode: string, barcode: string) {
    const lab = await this.lab(labCode);
    if (!barcode.trim()) throw new BadRequestException('barcode is required.');
    return runWithTenant({ labId: lab._id.toString() }, async () => {
      const specimens = await this.specimenModel.find({ barcode: barcode.trim().toUpperCase() }).limit(5).exec();
      if (specimens.length === 0) throw new NotFoundException('No specimen matches this barcode.');
      const specimen = specimens[0]!;
      const caseDoc = await this.caseModel.findById(specimen.caseId).exec();
      if (!caseDoc) throw new NotFoundException('Case not found for this specimen.');
      const [patient, requests] = await Promise.all([
        this.patientModel.findById(caseDoc.patientId).exec(),
        this.requestModel.find({ caseId: caseDoc._id }).sort({ code: 1 }).exec(),
      ]);
      return {
        tenantId: lab.code,
        labId: lab._id.toString(),
        barcode: specimen.barcode,
        specimen: {
          id: specimen._id.toString(),
          label: specimen.label,
          barcode: specimen.barcode,
          specimenType: specimen.specimenType,
          site: specimen.site,
          receivedAt: specimen.receivedAt,
        },
        case: {
          id: caseDoc._id.toString(),
          accessionNumber: caseDoc.accessionNumber,
          priority: caseDoc.priority,
          status: caseDoc.status,
          receivedAt: caseDoc.receivedAt,
        },
        patient: patient
          ? {
              id: patient._id.toString(),
              mrn: patient.mrn,
              firstName: patient.firstName,
              lastName: patient.lastName,
              sex: patient.sex,
              dateOfBirth: patient.dateOfBirth,
              age: patient.age,
            }
          : null,
        tests: requests.map((request) => ({
          testRequestId: request._id.toString(),
          testCode: request.code,
          testName: request.name,
          discipline: request.discipline,
          status: request.status,
          priority: request.priority,
        })),
      };
    });
  }

  async submitResults(labCode: string, payload: IntegrationResultPayload) {
    if (!payload.idempotencyKey) throw new BadRequestException('idempotencyKey is required.');
    if (!payload.limsTestCode) throw new BadRequestException('limsTestCode is required.');
    if (!Array.isArray(payload.observations) || payload.observations.length === 0) {
      throw new BadRequestException('At least one result observation is required.');
    }
    const lab = await this.lab(labCode);
    const actor = await this.integrationActor(lab, payload.limsUserId ?? null);
    const key = `instrument:${lab._id.toString()}:${payload.idempotencyKey}`;
    const requestHash = this.idempotency.hash(payload);
    const result = await this.idempotency.run(key, requestHash, 'instrument-integration', () =>
      runWithTenant({ labId: lab._id.toString() }, async () => {
        if (!payload.barcode) throw new BadRequestException('barcode is required.');
        const specimen = await this.specimenModel
          .findOne({ barcode: payload.barcode.trim().toUpperCase() })
          .exec();
        if (!specimen) throw new NotFoundException('No specimen matches this barcode.');
        const caseDoc = await this.caseModel.findById(specimen.caseId).exec();
        if (!caseDoc) throw new NotFoundException('Case not found for this specimen.');
        const testRequest = await this.requestModel
          .findOne({
            caseId: caseDoc._id,
            code: payload.limsTestCode.toUpperCase(),
          })
          .exec();
        if (!testRequest) {
          throw new NotFoundException(
            `No ordered test ${payload.limsTestCode.toUpperCase()} exists on this case.`,
          );
        }
        let resultDoc = await this.resultModel.findOne({ testRequestId: testRequest._id }).exec();
        if (!resultDoc) {
          const created = await this.results.create(testRequest._id.toString(), actor);
          resultDoc = await this.resultModel.findById(created.id).exec();
          if (!resultDoc) throw new NotFoundException('Result could not be created.');
        }
        if (resultDoc.status === 'VERIFIED' || resultDoc.status === 'RELEASED') {
          throw new ConflictException('The result is locked after verification/release.');
        }
        const values = payload.observations.map((observation) => ({
          analyteKey: observation.limsAnalyteKey?.trim() || observation.analyzerCode,
          value: observation.value,
        }));
        const updated = await this.results.update(resultDoc._id.toString(), { values }, actor);
        return {
          accepted: true,
          labCode: lab.code,
          profileId: payload.profileId,
          rawMessageId: payload.rawMessageId,
          testRequestId: testRequest._id.toString(),
          resultId: updated.id,
          status: updated.status,
          critical: updated.critical,
        };
      }),
    );
    return { ...result.value, duplicate: result.duplicate };
  }

  async submitAdt(labCode: string, payload: {
    idempotencyKey: string;
    patient?: {
      mrn?: string | null;
      firstName?: string | null;
      lastName?: string | null;
      sex?: string | null;
      dateOfBirth?: string | null;
    };
  }) {
    if (!payload.idempotencyKey) throw new BadRequestException('idempotencyKey is required.');
    const patient = payload.patient;
    if (!patient?.mrn) throw new BadRequestException('ADT patient.mrn is required.');
    if (!patient.firstName || !patient.lastName) {
      throw new BadRequestException('ADT patient first and last names are required.');
    }
    const lab = await this.lab(labCode);
    const actor = await this.integrationActor(lab, null);
    const key = `instrument:adt:${lab._id.toString()}:${payload.idempotencyKey}`;
    const result = await this.idempotency.run(key, this.idempotency.hash(payload), 'instrument-integration-adt', () =>
      runWithTenant({ labId: lab._id.toString() }, async () => {
        const existing = await this.patientModel
          .findOne({ mrn: patient.mrn!.trim().toUpperCase() })
          .exec();
        if (existing) {
          return {
            accepted: true,
            created: false,
            patientId: existing._id.toString(),
            mrn: existing.mrn,
          };
        }
        const sexMap: Record<string, 'MALE' | 'FEMALE' | 'OTHER' | 'UNKNOWN'> = {
          M: 'MALE',
          F: 'FEMALE',
          O: 'OTHER',
          U: 'UNKNOWN',
          MALE: 'MALE',
          FEMALE: 'FEMALE',
          OTHER: 'OTHER',
          UNKNOWN: 'UNKNOWN',
        };
        const created = await this.patients.create(
          {
            mrn: patient.mrn!.trim().toUpperCase(),
            firstName: patient.firstName!.trim(),
            lastName: patient.lastName!.trim(),
            sex: sexMap[(patient.sex ?? 'UNKNOWN').toUpperCase()] ?? 'UNKNOWN',
            ...(patient.dateOfBirth ? { dateOfBirth: patient.dateOfBirth } : {}),
          },
          actor,
        );
        return { accepted: true, created: true, patientId: created.id, mrn: created.mrn };
      }),
    );
    return { ...result.value, duplicate: result.duplicate };
  }

  private async integrationActor(lab: LabEntity, limsUserId: string | null): Promise<AuthenticatedUser> {
    let user: UserEntity | null = null;
    if (limsUserId && Types.ObjectId.isValid(limsUserId)) {
      user = await this.userModel.findById(limsUserId).exec();
    }
    if (!user) {
      user = await this.userModel.findOne({ role: 'LAB_ADMIN', active: true }).exec();
    }
    if (!user) throw new NotFoundException('No active laboratory integration user is configured.');
    return {
      id: user._id.toString(),
      labId: lab._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      subspecialties: user.subspecialties ?? [],
      disciplines: lab.enabledDisciplines,
      labEnabledDisciplines: lab.enabledDisciplines,
    };
  }
}
