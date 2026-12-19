import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getConnectionToken } from '@nestjs/mongoose';
import mongoose, { Types, type Connection } from 'mongoose';
import request from 'supertest';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import {
  flattenProtocolFields,
  protocolContentSchema,
  type ProtocolContent,
  type ReportData,
} from '@lims/shared';
import { hashPassword } from '../src/common/utils/crypto';
import { breastProtocol } from '../src/seed/protocol-seed';

jest.setTimeout(180_000);
const PASSWORD = 'Phase5Http#2026';
const PIN = '482913';
const unique = Date.now().toString().slice(-6);

describe('Phase 5 report HTTP (real MongoDB)', () => {
  let app: INestApplication;
  let connection: Connection;
  let http: ReturnType<INestApplication['getHttpServer']>;
  let labA: Types.ObjectId;
  let labB: Types.ObjectId;
  let pathA: Types.ObjectId;
  let pathB: Types.ObjectId;
  let noCredA: Types.ObjectId;
  let adminA: Types.ObjectId;
  let techA: Types.ObjectId;
  let checklistId: Types.ObjectId;
  let protocolContent: ProtocolContent;
  let protocolA: Types.ObjectId;
  let tokenA: string;
  let tokenB: string;
  let tokenNoCred: string;
  let tokenAdmin: string;
  let tokenTech: string;
  let caseCounter = 0;
  const tmpRoot = path.resolve(process.cwd(), '.phase5-http-tmp');
  const uri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017/histo_phase5_http?replicaSet=rs0&directConnection=true';

  beforeAll(async () => {
    const clean = await mongoose.createConnection(uri).asPromise();
    await clean.dropDatabase();
    await clean.close();
    await mkdir(path.join(tmpRoot, 'storage'), { recursive: true });
    process.env.NODE_ENV = 'test';
    process.env.MONGODB_URI = uri;
    process.env.API_PORT = '4101';
    process.env.API_PREFIX = 'api';
    process.env.CORS_ORIGINS = 'http://localhost:3000';
    process.env.PUBLIC_WEB_URL = 'http://localhost:3000';
    process.env.PUBLIC_API_URL = 'http://localhost:4101/api';
    process.env.SWAGGER_ENABLED = 'false';
    process.env.LOG_LEVEL = 'silent';
    process.env.QUEUES_ENABLED = 'false';
    process.env.STORAGE_DIR = path.join(tmpRoot, 'storage');
    process.env.JWT_ACCESS_SECRET = 'e2e-access-secret-000000000000000000000000000000';
    process.env.JWT_REFRESH_SECRET = 'e2e-refresh-secret-00000000000000000000000000000';
    process.env.JWT_ACCESS_TTL = '15m';
    process.env.JWT_REFRESH_TTL = '7d';
    process.env.PORTAL_DEBUG = 'true';
    process.env.HL7_LAB_CODE = 'E2E1';
    process.env.PAYMENTS_MODE = 'mock';
    process.env.WSI_WEBHOOK_SECRET = 'e2e-wsi-webhook-secret-0000000000';
    const { AppModule } = await import('../src/app.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: false } }));
    await app.init();
    http = app.getHttpServer();
    connection = app.get<Connection>(getConnectionToken());
    await seed();
  });

  afterAll(async () => {
    if (app) await app.close();
    await rm(tmpRoot, { recursive: true, force: true });
  });

  async function seed() {
    labA = new Types.ObjectId(); labB = new Types.ObjectId();
    pathA = new Types.ObjectId(); pathB = new Types.ObjectId(); noCredA = new Types.ObjectId(); adminA = new Types.ObjectId(); techA = new Types.ObjectId();
    const now = new Date();
    const passwordHash = await hashPassword(PASSWORD);
    const pinHash = await hashPassword(PIN);
    const lab = (id: Types.ObjectId, code: string) => ({
      _id: id, code, name: `Phase5 ${code}`, address: 'Lagos', phone: '+2348000000000', email: `${code.toLowerCase()}@test.local`,
      accessionPrefix: code, enabledDisciplines: ['HISTOPATHOLOGY'], accessionPrefixes: {}, accessionFormat: '{PREFIX}-{YYYY}-{SEQ:4}', accessionCounters: {},
      tatHours: { FROZEN: 1, URGENT: 24, ROUTINE: 72 }, tatWarningPercent: 80, timezone: 'Africa/Lagos', qaSamplingPercent: 0, currency: 'NGN', letterhead: {}, active: true, createdAt: now, updatedAt: now,
    });
    await connection.collection('labs').insertMany([lab(labA, 'P5A'), lab(labB, 'P5B')]);
    const user = (id: Types.ObjectId, labId: Types.ObjectId, email: string, opts: Record<string, unknown> = {}) => ({
      _id: id, labId, name: email, email, phone: null, passwordHash, pinHash: id.equals(pathA) ? pinHash : null, role: 'PATHOLOGIST', subspecialties: ['Breast'], disciplines: ['HISTOPATHOLOGY'], active: true, refreshTokenHash: null, lastLoginAt: null, createdAt: now, updatedAt: now, ...opts,
    });
    await connection.collection('users').insertMany([
      user(pathA, labA, `path-a-${unique}@test.local`), user(pathB, labB, `path-b-${unique}@test.local`), user(noCredA, labA, `path-nocred-${unique}@test.local`), user(adminA, labA, `admin-${unique}@test.local`, { role: 'LAB_ADMIN' }), user(techA, labA, `tech-${unique}@test.local`, { role: 'TECHNOLOGIST' }),
    ]);
    await connection.collection('histopathology_credentials').insertMany([
      { _id: new Types.ObjectId(), labId: labA, userId: pathA, credentialType: 'MDCN', credentialNumber: 'MDCN-1', issuingBody: 'MDCN', expiresAt: new Date(Date.now() + 86400000), competencyAssessedAt: now, competencyExpiresAt: new Date(Date.now() + 86400000), active: true, createdAt: now, updatedAt: now },
      { _id: new Types.ObjectId(), labId: labB, userId: pathB, credentialType: 'MDCN', credentialNumber: 'MDCN-2', issuingBody: 'MDCN', expiresAt: new Date(Date.now() + 86400000), competencyAssessedAt: now, competencyExpiresAt: new Date(Date.now() + 86400000), active: true, createdAt: now, updatedAt: now },
    ]);
    protocolContent = protocolContentSchema.parse(breastProtocol);
    protocolA = new Types.ObjectId();
    await connection.collection('protocols').insertOne({ _id: protocolA, labId: labA, key: 'phase5_breast', title: protocolContent.title, cancerType: protocolContent.cancerType, subspecialty: protocolContent.subspecialty, version: 1, active: true, content: protocolContent, createdAt: now, updatedAt: now });
    checklistId = new Types.ObjectId();
    await connection.collection('histopathology_configs').insertMany([
      { _id: checklistId, labId: labA, type: 'CHECKLIST', code: 'BREAST_INVASIVE', name: 'Breast', datasetName: 'Invasive Carcinoma of the Breast', datasetVersion: '2.1', publicationDate: new Date('2022-06-01'), stagingEditionExpected: 'AJCC_8', stagingEditionVerified: true, version: 1, status: 'ACTIVE', licenceConfirmed: true, isSeed: false, createdAt: now, updatedAt: now },
      { _id: new Types.ObjectId(), labId: labA, type: 'STAGING_EDITION', code: 'BREAST_INVASIVE', name: 'Breast staging setting', stagingEdition: 'AJCC_8', version: 1, status: 'ACTIVE', isSeed: false, createdAt: now, updatedAt: now },
    ]);
    tokenA = await login('P5A', `path-a-${unique}@test.local`);
    tokenB = await login('P5B', `path-b-${unique}@test.local`);
    tokenNoCred = await login('P5A', `path-nocred-${unique}@test.local`);
    tokenAdmin = await login('P5A', `admin-${unique}@test.local`);
    tokenTech = await login('P5A', `tech-${unique}@test.local`);
  }

  async function login(labCode: string, email: string): Promise<string> {
    const res = await request(http).post('/api/auth/login').send({ labCode, email, password: PASSWORD }).expect(200);
    return res.body.accessToken as string;
  }
  function auth(token: string) { return { Authorization: `Bearer ${token}` }; }
  function buildCompleteReport(content: ProtocolContent): ReportData {
    const data: ReportData = {};
    for (const field of flattenProtocolFields(content)) {
      if (field.type === 'select') data[field.key] = field.options?.[0]?.value ?? 'value';
      else if (field.type === 'multiselect') data[field.key] = field.options?.[0]?.value ? [field.options[0].value] : [];
      else if (field.type === 'boolean') data[field.key] = true;
      else if (field.type === 'number') data[field.key] = field.min ?? 1;
      else if (field.type === 'date') data[field.key] = '2026-01-15';
      else data[field.key] = 'Complete structured finding.';
    }
    return data;
  }
  async function newCase(labId = labA): Promise<string> {
    const id = new Types.ObjectId();
    caseCounter += 1;
    await connection.collection('cases').insertOne({
      _id: id, labId, accessionNumber: `P5-${unique}-${caseCounter}`, patientId: new Types.ObjectId(), priority: 'ROUTINE', priorityRank: 2,
      status: 'PENDING_REVIEW', statusChangedAt: new Date(), clinicalHistory: 'Breast mass.', clinicalDiagnosis: null, subspecialty: 'Breast',
      referringClinician: { name: 'Dr Referrer' }, assignedPathologistId: labId.equals(labA) ? pathA : pathB, receivedAt: new Date(), tatDeadline: new Date(Date.now() + 86400000), summary: { specimenCount: 0, blockCount: 0, slideCount: 0 }, createdAt: new Date(), updatedAt: new Date(),
    });
    return id.toString();
  }
  async function createReport(labId = labA): Promise<string> {
    const caseId = await newCase(labId);
    const res = await request(http).post(`/api/reports/case/${caseId}`).set(auth(tokenA)).send({ protocolId: protocolA.toString() }).expect(201);
    return res.body.id as string;
  }
  async function bind(reportId: string) {
    await request(http).post(`/api/reports/${reportId}/context`).set(auth(tokenA)).send({ checklistId: checklistId.toString(), codingEdition: 'ICDO3_2' }).expect(201);
  }
  async function complete(reportId: string) {
    await request(http).patch(`/api/reports/${reportId}`).set(auth(tokenA)).send({ data: buildCompleteReport(protocolContent) }).expect(200);
  }
  async function otherTenantDenied(reportId: string) {
    await request(http).get(`/api/reports/${reportId}`).set(auth(tokenB)).expect(404);
    await request(http).post(`/api/reports/${reportId}/sign-out`).set(auth(tokenB)).send({ password: PASSWORD }).expect(404);
  }

  it('blocks empty synoptic fields, unbound context and invalid credentials', async () => {
    const empty = await createReport(); await bind(empty);
    await request(http).post(`/api/reports/${empty}/sign-out`).set(auth(tokenA)).send({ password: PASSWORD }).expect(400);
    await otherTenantDenied(empty);
    const unbound = await createReport(); await complete(unbound);
    const legacy = await request(http).get(`/api/reports/${unbound}`).set(auth(tokenA)).expect(200);
    expect(legacy.body.contextBound).toBe(false);
    await request(http).post(`/api/reports/${unbound}/sign-out`).set(auth(tokenA)).send({ password: PASSWORD }).expect(400);
    await otherTenantDenied(unbound);
    const noCred = await createReport(); await bind(noCred); await complete(noCred);
    await request(http).post(`/api/reports/${noCred}/sign-out`).set(auth(tokenNoCred)).send({ password: PASSWORD }).expect(403);
    await request(http).get(`/api/reports/${noCred}`).set(auth(tokenB)).expect(404);
    await request(http).post(`/api/reports/${noCred}/sign-out`).set(auth(tokenB)).send({ password: PASSWORD }).expect(404);
  });

  it('signs out with a password and a PIN, then addendum/amendment preserve context and originals', async () => {
    const passwordReport = await createReport(); await bind(passwordReport); await complete(passwordReport);
    const signed = await request(http).post(`/api/reports/${passwordReport}/sign-out`).set(auth(tokenA)).send({ password: PASSWORD }).expect(201);
    const original = signed.body.versions[0];
    expect(original.datasetName).toBe('Invasive Carcinoma of the Breast');
    expect(original.stagingEdition).toBe('AJCC_8');
    expect(original.codingEdition).toBe('ICDO3_2');
    await otherTenantDenied(passwordReport);
    await request(http).post(`/api/reports/${passwordReport}/addendum`).set(auth(tokenA)).send({ text: 'Addendum after sign-out.' }).expect(201);
    await request(http).post(`/api/reports/${passwordReport}/addendum`).set(auth(tokenB)).send({ text: 'Cross tenant addendum.' }).expect(404);
    const amended = await request(http).post(`/api/reports/${passwordReport}/amend`).set(auth(tokenA)).send({ reason: 'Correction after review.', data: buildCompleteReport(protocolContent) }).expect(201);
    await request(http).post(`/api/reports/${passwordReport}/amend`).set(auth(tokenB)).send({ reason: 'Cross tenant amendment.', data: buildCompleteReport(protocolContent) }).expect(404);
    expect(amended.body.versions.length).toBeGreaterThanOrEqual(3);
    expect(amended.body.versions[0]).toEqual(original);
    for (const version of amended.body.versions) {
      expect(version.datasetName).toBe('Invasive Carcinoma of the Breast');
      expect(version.stagingEdition).toBe('AJCC_8');
      expect(version.codingEdition).toBe('ICDO3_2');
    }
    const pinReport = await createReport(); await bind(pinReport); await complete(pinReport);
    await request(http).post(`/api/reports/${pinReport}/sign-out`).set(auth(tokenA)).send({ pin: PIN }).expect(201);
    await request(http).get(`/api/reports/${pinReport}`).set(auth(tokenB)).expect(404);
    await request(http).post(`/api/reports/${pinReport}/sign-out`).set(auth(tokenB)).send({ password: PASSWORD }).expect(404);
  });

  it('creates blocks, queues labels, records edits and locks the gross record after sign-out', async () => {
    const caseId = await newCase();
    const specimenId = new Types.ObjectId();
    const now = new Date();
    await connection.collection('specimens').insertOne({ _id: specimenId, labId: labA, caseId: new Types.ObjectId(caseId), sequence: 1, label: 'A', barcode: `P5-SP-${unique}`, specimenType: 'Breast', site: 'Breast', status: 'ACCESSIONED', receivedAt: now, createdAt: now, updatedAt: now });
    const templateId = new Types.ObjectId();
    await connection.collection('histopathology_gross_templates').insertOne({ _id: templateId, labId: labA, code: 'P5_HTTP', name: 'Phase5 HTTP gross', specimenType: 'Breast', version: 1, status: 'ACTIVE', requiredFields: ['specimenType'], picklists: {}, measurementSchema: null, cassetteKey: 'A1', photoRequired: false, specialHandling: ['INKING'], blockLabelSuggestions: ['A1'], blockCountSuggestion: 1, createdAt: now, updatedAt: now });
    const created = await request(http).post('/api/histopathology/gross-records').set(auth(tokenA)).send({ templateId: templateId.toString(), caseId, specimenId: specimenId.toString(), data: { specimenType: 'Breast' }, grossDescription: 'Original gross description.', blockLabels: ['A1', 'A2', 'B1'], blockCount: 3 }).expect(201);
    const grossId = created.body.id as string;
    await request(http).get(`/api/histopathology/gross-records/${grossId}`).set(auth(tokenB)).expect(404);
    await request(http).post(`/api/histopathology/gross-records/${grossId}/complete`).set(auth(tokenB)).send({}).expect(404);
    await request(http).post(`/api/histopathology/gross-records/${grossId}/complete`).set(auth(tokenA)).send({}).expect(201);
    const grossAfter = await connection.collection('histopathology_gross_records').findOne({ _id: new Types.ObjectId(grossId) });
    expect(grossAfter?.blockIds?.length).toBe(3);
    const run = await request(http).post('/api/histopathology/processing-runs').set(auth(tokenA)).send({ blockIds: grossAfter?.blockIds?.map((id: Types.ObjectId) => id.toString()) }).expect(201);
    await request(http).post(`/api/histopathology/processing-runs/${run.body.id}/start`).set(auth(tokenA)).expect(201);
    const blockedBarcode = await connection.collection('blocks').findOne({ _id: grossAfter?.blockIds?.[0] });
    await request(http).post('/api/custody/scan').set(auth(tokenTech)).send({ barcode: blockedBarcode?.barcode, station: 'EMBEDDING' }).expect(409);
    const blocks = await connection.collection('blocks').find({ caseId: new Types.ObjectId(caseId) }).sort({ blockNumber: 1 }).toArray();
    expect(blocks.map((block) => block.label)).toEqual(['A1', 'A2', 'B1']);
    const queue = await connection.collection('histopathology_gross_label_queue').find({ grossRecordId: new Types.ObjectId(grossId) }).toArray();
    expect(queue.map((row) => row.label)).toEqual(['A1', 'A2', 'B1']);
    await request(http).post(`/api/histopathology/gross-records/${grossId}/update`).set(auth(tokenA)).send({ grossDescription: 'Edited before sign-out.' }).expect(201);
    const edits = await connection.collection('histopathology_gross_edits').find({ grossRecordId: new Types.ObjectId(grossId) }).toArray();
    expect(edits.some((edit) => edit.field === 'grossDescription' && edit.oldValue === 'Original gross description.' && edit.newValue === 'Edited before sign-out.')).toBe(true);
    await request(http).post(`/api/histopathology/gross-records/${grossId}/sign-out`).set(auth(tokenB)).send({}).expect(404);
    await request(http).post(`/api/histopathology/gross-records/${grossId}/sign-out`).set(auth(tokenA)).send({}).expect(201);
    await request(http).post(`/api/histopathology/gross-records/${grossId}/update`).set(auth(tokenA)).send({ grossDescription: 'Should fail.' }).expect(409);
    await request(http).post(`/api/histopathology/gross-records/${grossId}/update`).set(auth(tokenB)).send({ grossDescription: 'Cross tenant.' }).expect(404);
  });

  it('hashes PINs with bcrypt, locks repeated failures, and audits failed sign-out attempts', async () => {
    const report = await createReport();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(http).post(`/api/reports/${report}/sign-out`).set(auth(tokenA)).send({ password: 'wrong-password' }).expect(401);
    }
    await request(http).post(`/api/reports/${report}/sign-out`).set(auth(tokenA)).send({ password: PASSWORD }).expect(429);
    await request(http).get(`/api/reports/${report}`).set(auth(tokenB)).expect(404);
    await request(http).post(`/api/reports/${report}/sign-out`).set(auth(tokenB)).send({ password: PASSWORD }).expect(404);
    const user = await connection.collection('users').findOne({ _id: pathA });
    expect(user?.pinHash).toMatch(/^\$2[aby]\$/);
    expect(user?.pinHash).not.toBe(PIN);
    expect(user?.signOutFailedAttempts).toBeGreaterThanOrEqual(5);
    expect(user?.signOutLockedUntil).toBeInstanceOf(Date);
    const failedAudits = await connection.collection('audit_logs').find({ action: 'SIGN_OUT', entityId: report, 'after.status': 'FAILED' }).toArray();
    expect(failedAudits.length).toBeGreaterThanOrEqual(5);
    await request(http).post(`/api/users/${pathA}/unlock-signout`).set(auth(tokenB)).send({ reason: 'x' }).expect(403);
    await request(http).post(`/api/users/${pathA}/unlock-signout`).set(auth(tokenAdmin)).send({}).expect(400);
    await request(http).post(`/api/users/${pathA}/unlock-signout`).set(auth(tokenAdmin)).send({ reason: 'Verified identity and cleared lock.' }).expect(201);
    const unlocked = await connection.collection('users').findOne({ _id: pathA });
    expect(unlocked?.signOutLockedUntil).toBeNull();
    const lockNotices = await connection.collection('notifications').find({ type: 'SIGN_OUT_LOCKED' }).toArray();
    expect(lockNotices.length).toBeGreaterThan(0);
    const unlockNotices = await connection.collection('notifications').find({ type: 'SIGN_OUT_UNLOCKED' }).toArray();
    expect(unlockNotices.length).toBeGreaterThan(0);
  });
});
