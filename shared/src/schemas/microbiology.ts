import { z } from 'zod';
import { AST_INTERPRETATIONS, AST_METHODS, BREAKPOINT_STANDARDS, ORGANISM_GRAMS } from '../constants';

export const organismSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  gram: z.enum(ORGANISM_GRAMS),
  whonetCode: z.string().trim().max(40).nullable().optional(),
  active: z.boolean().optional(),
});

export const antibioticSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  className: z.string().trim().min(1).max(80),
  whonetCode: z.string().trim().max(40).nullable().optional(),
  active: z.boolean().optional(),
});

export const breakpointSchema = z.object({
  standard: z.enum(BREAKPOINT_STANDARDS),
  version: z.string().trim().min(1).max(40),
  organismCode: z.string().trim().min(1).max(40),
  antibioticCode: z.string().trim().min(1).max(40),
  method: z.enum(AST_METHODS),
  susceptibleThreshold: z.number(),
  resistantThreshold: z.number(),
  unit: z.string().trim().max(30).nullable().optional(),
  firstLine: z.boolean().optional(),
  active: z.boolean().optional(),
  sourceUrl: z.string().trim().url().max(500).optional(),
  sourceCitation: z.string().trim().max(500).optional(),
});

export const cultureSchema = z.object({
  testRequestId: z.string().trim().min(1).optional(),
  specimenId: z.string().trim().min(1).optional(),
  ward: z.string().trim().max(80).nullable().optional(),
  specimenType: z.string().trim().min(1).max(80).optional(),
  plateType: z.string().trim().max(80).nullable().optional(),
  media: z.string().trim().max(80).nullable().optional(),
  incubation: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(2_000).nullable().optional(),
}).refine((value) => value.testRequestId || value.specimenId, {
  message: 'A test request or specimen is required.',
});

export const microReceiveSchema = z.object({
  barcode: z.string().trim().min(2).max(120),
  testRequestId: z.string().trim().min(1).optional(),
  ward: z.string().trim().max(80).nullable().optional(),
  plateType: z.string().trim().max(80).nullable().optional(),
  media: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(2_000).nullable().optional(),
});

export const microApproveSchema = z.object({
  reportText: z.string().trim().min(10, 'Write an interpretation before approving the report.').max(8_000),
  version: z.number().int().positive().optional(),
  acknowledgeFlags: z.array(z.string().trim().max(80)).max(30).optional(),
});

export const microRuleSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  organismCode: z.string().trim().max(40).nullable().optional(),
  antibioticCode: z.string().trim().max(40).nullable().optional(),
  expectedInterpretation: z.enum(AST_INTERPRETATIONS).nullable().optional(),
  flagWhenDifferent: z.boolean().optional(),
  severity: z.enum(['INFO', 'WARNING', 'CRITICAL']).optional(),
  message: z.string().trim().min(2).max(500),
});

export const microRuleApproveSchema = z.object({
  approved: z.literal(true),
});

export const breakpointImportSchema = z.object({
  standard: z.enum(BREAKPOINT_STANDARDS),
  version: z.string().trim().min(1).max(40),
  sourceUrl: z.string().trim().url().max(500),
  sourceCitation: z.string().trim().min(4).max(500),
  usageTermsAccepted: z.literal(true),
  rows: z.array(
    z.object({
      organismCode: z.string().trim().min(1).max(40),
      antibioticCode: z.string().trim().min(1).max(40),
      method: z.enum(AST_METHODS),
      susceptibleThreshold: z.number(),
      resistantThreshold: z.number(),
      unit: z.string().trim().max(30).nullable().optional(),
      firstLine: z.boolean().optional(),
    }),
  ).min(1).max(5000),
});

export const microWhonetApprovalSchema = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  ward: z.string().trim().max(80).nullable().optional(),
  purpose: z.string().trim().min(5).max(500),
  anonymized: z.literal(true),
  usageTermsAccepted: z.literal(true),
});

export const cultureUpdateSchema = z.object({
  status: z
    .enum(['PLATED', 'INCUBATING', 'READ', 'ID_DONE', 'AST_DONE', 'REPORTED', 'REJECTED'])
    .optional(),
  plateType: z.string().trim().max(80).nullable().optional(),
  media: z.string().trim().max(80).nullable().optional(),
  incubation: z.string().trim().max(120).nullable().optional(),
  organismCode: z.string().trim().max(40).nullable().optional(),
  colonyCount: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(2_000).nullable().optional(),
  resistanceFlags: z.array(z.string().trim().max(30)).max(10).optional(),
});

export const susceptibilitySchema = z.object({
  isolateId: z.string().trim().min(1),
  antibioticCode: z.string().trim().min(1),
  method: z.enum(AST_METHODS),
  value: z.number(),
  notes: z.string().trim().max(500).nullable().optional(),
});
