import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Model, Types, type Connection } from 'mongoose';
import { checkTransition, type Paginated, type Specimen } from '@lims/shared';
import { currentActor } from '../../common/utils/actor';
import { buildPaginated } from '../../common/utils/format';
import { withTransaction } from '../../common/utils/transaction';
import { toSpecimen } from '../../common/serializers/entities';
import { AuditService } from '../audit/audit.service';
import { CaseModelName, type CaseEntity } from '../cases/case.schema';
import { CustodyService } from '../custody/custody.service';
import {
  SpecimenModelName,
  SpecimenStorageEventModelName,
  type SpecimenEntity,
  type SpecimenStorageEventEntity,
} from './specimen.schema';
import type {
  DisposeSpecimenDto,
  RetrieveSpecimenDto,
  SpecimenListQueryDto,
  StoreSpecimenDto,
} from './dto/specimen.dto';

@Injectable()
export class SpecimensService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(SpecimenModelName) private readonly specimenModel: Model<SpecimenEntity>,
    @InjectModel(CaseModelName) private readonly caseModel: Model<CaseEntity>,
    @InjectModel(SpecimenStorageEventModelName)
    private readonly storageEventModel: Model<SpecimenStorageEventEntity>,
    private readonly custody: CustodyService,
    private readonly audit: AuditService,
  ) {}

  async list(query: SpecimenListQueryDto): Promise<Paginated<Specimen>> {
    const filter: Record<string, unknown> = {};
    if (query.caseId) filter.caseId = new Types.ObjectId(query.caseId);
    const [specimens, total] = await Promise.all([
      this.specimenModel
        .find(filter)
        .sort({ receivedAt: -1, sequence: 1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .exec(),
      this.specimenModel.countDocuments(filter).exec(),
    ]);
    return buildPaginated(specimens.map(toSpecimen), total, query.page, query.limit);
  }

  async storageEvents(id: string) {
    const specimen = await this.specimenModel.findById(id).exec();
    if (!specimen) throw new NotFoundException('Specimen not found.');
    const events = await this.storageEventModel
      .find({ specimenId: specimen._id })
      .sort({ occurredAt: -1 })
      .exec();
    return events.map((event) => this.toStorageEvent(event));
  }

  async store(id: string, dto: StoreSpecimenDto): Promise<Specimen> {
    const retention = dto.retentionUntil ? new Date(dto.retentionUntil) : null;
    if (retention && Number.isNaN(retention.getTime())) {
      throw new BadRequestException('retentionUntil must be a valid date.');
    }
    const actor = currentActor();
    const specimen = await withTransaction(this.connection, async (session) => {
      const current = await this.specimenModel.findById(id).session(session).exec();
      if (!current) throw new NotFoundException('Specimen not found.');
      if (current.disposedAt) throw new ConflictException('This specimen has been disposed.');
      const before = toSpecimen(current);
      current.storageLocation = dto.location.trim();
      current.retentionUntil = retention;
      await current.save({ session });
      await this.storageEventModel.create(
        [
          {
            specimenId: current._id,
            caseId: current.caseId,
            type: 'STORED',
            location: current.storageLocation,
            retentionUntil: retention,
            reason: dto.note?.trim() || null,
            actorId: actor.userId ? new Types.ObjectId(actor.userId) : null,
          },
        ],
        { session },
      );
      await this.audit.record(
        {
          action: 'UPDATE',
          entityType: 'Specimen',
          entityId: current._id.toString(),
          caseId: current.caseId.toString(),
          before,
          after: toSpecimen(current),
          metadata: { action: 'STORED', actor: actor.userName },
        },
        session,
      );
      return current;
    });
    return toSpecimen(specimen);
  }

  async retrieve(id: string, dto: RetrieveSpecimenDto): Promise<Specimen> {
    const actor = currentActor();
    const specimen = await withTransaction(this.connection, async (session) => {
      const current = await this.specimenModel.findById(id).session(session).exec();
      if (!current) throw new NotFoundException('Specimen not found.');
      if (current.disposedAt) throw new ConflictException('This specimen has been disposed.');
      const before = toSpecimen(current);
      current.storageLocation = null;
      await current.save({ session });
      await this.storageEventModel.create(
        [
          {
            specimenId: current._id,
            caseId: current.caseId,
            type: 'RETRIEVED',
            location: before.storageLocation,
            retentionUntil: current.retentionUntil,
            reason: dto.reason?.trim() || null,
            actorId: actor.userId ? new Types.ObjectId(actor.userId) : null,
          },
        ],
        { session },
      );
      await this.audit.record(
        {
          action: 'UPDATE',
          entityType: 'Specimen',
          entityId: current._id.toString(),
          caseId: current.caseId.toString(),
          before,
          after: toSpecimen(current),
          metadata: { action: 'RETRIEVED', actor: actor.userName },
        },
        session,
      );
      return current;
    });
    return toSpecimen(specimen);
  }

  async dispose(id: string, dto: DisposeSpecimenDto): Promise<Specimen> {
    const actor = currentActor();
    const specimen = await withTransaction(this.connection, async (session) => {
      const current = await this.specimenModel.findById(id).session(session).exec();
      if (!current) throw new NotFoundException('Specimen not found.');
      if (current.disposedAt) throw new ConflictException('This specimen has already been disposed.');
      const before = toSpecimen(current);
      current.disposedAt = new Date();
      current.disposedBy = actor.userId ? new Types.ObjectId(actor.userId) : null;
      current.disposalReason = dto.reason.trim();
      current.storageLocation = null;
      await current.save({ session });
      await this.storageEventModel.create(
        [
          {
            specimenId: current._id,
            caseId: current.caseId,
            type: 'DISPOSED',
            location: before.storageLocation,
            retentionUntil: current.retentionUntil,
            reason: current.disposalReason,
            actorId: actor.userId ? new Types.ObjectId(actor.userId) : null,
          },
        ],
        { session },
      );
      await this.audit.record(
        {
          action: 'UPDATE',
          entityType: 'Specimen',
          entityId: current._id.toString(),
          caseId: current.caseId.toString(),
          before,
          after: toSpecimen(current),
          metadata: { action: 'DISPOSED', reason: current.disposalReason, actor: actor.userName },
        },
        session,
      );
      return current;
    });
    return toSpecimen(specimen);
  }

  private toStorageEvent(event: SpecimenStorageEventEntity) {
    return {
      id: event._id.toString(),
      specimenId: event.specimenId.toString(),
      type: event.type,
      location: event.location,
      retentionUntil: event.retentionUntil?.toISOString() ?? null,
      reason: event.reason,
      actorId: event.actorId?.toString() ?? null,
      occurredAt: event.occurredAt.toISOString(),
    };
  }

  async reject(id: string, reason: string, reasonCode = 'OTHER'): Promise<Specimen> {
    const actor = currentActor();
    const specimen = await withTransaction(this.connection, async (session) => {
      const current = await this.specimenModel.findById(id).session(session).exec();
      if (!current) throw new NotFoundException('Specimen not found.');
      const check = checkTransition('SPECIMEN', current.status, 'REJECTED');
      if (!check.ok) throw new ConflictException(check.reason ?? 'Specimen cannot be rejected.');

      const caseDoc = await this.caseModel.findById(current.caseId).session(session).exec();
      if (!caseDoc) throw new NotFoundException('Case not found.');

      const before = toSpecimen(current);
      current.status = 'REJECTED';
      current.rejectionReason = reason;
      current.rejectionCode = reasonCode;
      await current.save({ session });

      await this.custody.append(
        {
          entityType: 'SPECIMEN',
          entityId: current._id,
          caseId: current.caseId,
          eventType: 'REJECTED',
          station: null,
          fromState: before.status,
          toState: 'REJECTED',
          reason,
          barcode: current.barcode,
          metadata: {
            label: current.label,
            ...(current.rejectionReason ? { rejectionReason: current.rejectionReason } : {}),
          },
        },
        actor,
        session,
      );

      await this.audit.record(
        {
          action: 'UPDATE',
          entityType: 'Specimen',
          entityId: current._id.toString(),
          caseId: caseDoc._id.toString(),
          before,
          after: toSpecimen(current),
          metadata: { reason, reasonCode },
        },
        session,
      );
      return current;
    });
    return toSpecimen(specimen);
  }
}
