export interface FixationPolicy {
  acceptedFixatives?: string[];
  breastColdIschaemiaMaxMinutes?: number;
  breastFixationMinHours?: number;
  breastFixationMaxHours?: number;
  minTissueToFixativeRatio?: number;
  largeSpecimenThresholdMl?: number | null;
}

export interface ReceiptInput {
  specimenType?: string | null;
  fixativeType?: string | null;
  fixativeVolumeMl?: number | null;
  tissueVolumeMl?: number | null;
  collectionAt?: Date | string | null;
  devascularisationAt?: Date | string | null;
  intoFixativeAt?: Date | string | null;
  fixationEndedAt?: Date | string | null;
  receivedAt?: Date | string | null;
}

export interface ReceiptEvaluation {
  flags: string[];
  coldIschaemiaMinutes: number | null;
  fixationHours: number | null;
  tissueToFixativeRatio: number | null;
  noFixativeAlert: boolean;
  wrongFixativeAlert: boolean;
  largeSpecimenSlicingPrompt: boolean;
}

function minutesBetween(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 60000);
}

export function evaluateFixation(input: ReceiptInput, policy: FixationPolicy): ReceiptEvaluation {
  const flags: string[] = [];
  const accepted = (policy.acceptedFixatives ?? []).map((value) => value.trim().toLowerCase());
  const fixative = input.fixativeType?.trim() ?? '';
  const noFixative = !fixative || !input.fixativeVolumeMl || input.fixativeVolumeMl <= 0;
  const wrongFixative = Boolean(fixative) && accepted.length > 0 && !accepted.includes(fixative.toLowerCase());
  const ratio =
    input.fixativeVolumeMl && input.tissueVolumeMl && input.tissueVolumeMl > 0
      ? input.fixativeVolumeMl / input.tissueVolumeMl
      : null;
  const start = input.collectionAt ?? input.devascularisationAt;
  const coldIschaemia =
    start && input.intoFixativeAt ? minutesBetween(new Date(start), new Date(input.intoFixativeAt)) : null;
  const fixationHours =
    input.intoFixativeAt && input.fixationEndedAt
      ? Math.round(((new Date(input.fixationEndedAt).getTime() - new Date(input.intoFixativeAt).getTime()) / 3600000) * 10) / 10
      : null;
  const isBreast = String(input.specimenType ?? '').toLowerCase().includes('breast');
  if (noFixative) flags.push('NO_FIXATIVE');
  if (wrongFixative) flags.push('WRONG_FIXATIVE');
  if (ratio !== null && policy.minTissueToFixativeRatio && ratio < policy.minTissueToFixativeRatio) {
    flags.push('LOW_TISSUE_TO_FIXATIVE_RATIO');
  }
  if (isBreast && coldIschaemia !== null && policy.breastColdIschaemiaMaxMinutes !== undefined && coldIschaemia > policy.breastColdIschaemiaMaxMinutes) {
    flags.push('BREAST_COLD_ISCHAEMIA_OVER_LIMIT');
  }
  if (isBreast && fixationHours !== null && policy.breastFixationMinHours !== undefined && fixationHours < policy.breastFixationMinHours) {
    flags.push('BREAST_FIXATION_TOO_SHORT');
  }
  if (isBreast && fixationHours !== null && policy.breastFixationMaxHours !== undefined && fixationHours > policy.breastFixationMaxHours) {
    flags.push('BREAST_FIXATION_TOO_LONG');
  }
  const largeSpecimen =
    Boolean(policy.largeSpecimenThresholdMl) &&
    input.tissueVolumeMl !== null &&
    input.tissueVolumeMl !== undefined &&
    input.tissueVolumeMl >= Number(policy.largeSpecimenThresholdMl);
  if (largeSpecimen) flags.push('LARGE_SPECIMEN_SLICE_BEFORE_FIXATION');
  return {
    flags,
    coldIschaemiaMinutes: coldIschaemia,
    fixationHours,
    tissueToFixativeRatio: ratio,
    noFixativeAlert: noFixative,
    wrongFixativeAlert: wrongFixative,
    largeSpecimenSlicingPrompt: largeSpecimen,
  };
}
