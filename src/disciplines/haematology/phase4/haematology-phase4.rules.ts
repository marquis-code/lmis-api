export interface RangeBand {
  low: number | null;
  high: number | null;
  sex?: string | null;
  ageMinDays?: number | null;
  ageMaxDays?: number | null;
  pregnancyTrimester?: number | null;
}

export function selectRange(
  bands: RangeBand[],
  context: { ageDays?: number | null; sex?: string | null; pregnancyTrimester?: number | null },
): RangeBand | null {
  const candidates = bands.filter((band) => {
    if (band.sex && context.sex && band.sex !== context.sex) return false;
    if (band.ageMinDays !== undefined && band.ageMinDays !== null && (context.ageDays ?? 0) < band.ageMinDays) return false;
    if (band.ageMaxDays !== undefined && band.ageMaxDays !== null && (context.ageDays ?? 0) > band.ageMaxDays) return false;
    if (band.pregnancyTrimester !== undefined && band.pregnancyTrimester !== null && band.pregnancyTrimester !== context.pregnancyTrimester) return false;
    return true;
  });
  return candidates[0] ?? null;
}

export function calculateInr(ptSeconds: number, mnptSeconds: number, isi: number): number | null {
  if (![ptSeconds, mnptSeconds, isi].every((value) => Number.isFinite(value))) return null;
  if (ptSeconds <= 0 || mnptSeconds <= 0 || isi <= 0) return null;
  return Number(Math.pow(ptSeconds / mnptSeconds, isi).toFixed(2));
}

export function deltaStatus(
  current: number,
  previous: number,
  limits: { absoluteLimit?: number | null; percentChangeLimit?: number | null },
): 'PASS' | 'HOLD' {
  const absolute = Math.abs(current - previous);
  const percent = previous === 0 ? 100 : Math.abs((current - previous) / previous) * 100;
  const exceeded =
    (limits.absoluteLimit !== null && limits.absoluteLimit !== undefined && absolute > limits.absoluteLimit) ||
    (limits.percentChangeLimit !== null && limits.percentChangeLimit !== undefined && percent > limits.percentChangeLimit);
  return exceeded ? 'HOLD' : 'PASS';
}

export function isAboCompatible(recipient: string, donor: string): boolean {
  const r = recipient.toUpperCase();
  const d = donor.toUpperCase();
  if (r === 'O') return d === 'O';
  if (r === 'A') return d === 'A' || d === 'O';
  if (r === 'B') return d === 'B' || d === 'O';
  if (r === 'AB') return ['A', 'B', 'AB', 'O'].includes(d);
  return false;
}

export function issueBlockReason(input: {
  unitStatus: string;
  effectiveExpiryAt: Date | string | null;
  now: Date;
  crossmatchResult?: string | null;
  crossmatchValidUntil?: Date | string | null;
  antibodyScreenPositive?: boolean;
  crossmatchMethod?: string | null;
  aboCompatible: boolean;
  twoPersonConfirmed: boolean;
  emergencyRelease: boolean;
}): string | null {
  if (input.unitStatus !== 'AVAILABLE' && input.unitStatus !== 'RESERVED') return 'Unit is not available for issue.';
  if (input.effectiveExpiryAt && new Date(input.effectiveExpiryAt).getTime() <= input.now.getTime()) return 'Unit is expired.';
  if (!input.aboCompatible) return 'ABO incompatibility.';
  if (!input.emergencyRelease) {
    if (!input.crossmatchResult || input.crossmatchResult !== 'COMPATIBLE') return 'A compatible crossmatch is required.';
    if (input.crossmatchValidUntil && new Date(input.crossmatchValidUntil).getTime() < input.now.getTime()) return 'Crossmatch is no longer valid.';
    if (input.antibodyScreenPositive && input.crossmatchMethod !== 'AHG') return 'Positive antibody screen requires an AHG crossmatch.';
    if (!input.twoPersonConfirmed) return 'Two-person issue confirmation is required.';
  }
  return null;
}
