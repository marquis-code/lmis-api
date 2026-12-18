export interface CalculatorInputs {
  totalCholesterol?: number;
  hdl?: number;
  triglycerides?: number;
  sodium?: number;
  chloride?: number;
  bicarbonate?: number;
  creatinine?: number;
  age?: number;
  sex?: 'MALE' | 'FEMALE';
  calcium?: number;
  albumin?: number;
  globulin?: number;
  glucose?: number;
  urea?: number;
  bun?: number;
  urineCreatinine?: number;
  urineVolumeMl?: number;
  serumCreatinine?: number;
  collectionHours?: number;
  unit?: 'mmol/L' | 'mg/dL' | 'umol/L';
}

function finite(value: number | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function ldlFriedewald(input: CalculatorInputs): { value: number; note?: string } | null {
  if (!finite(input.totalCholesterol) || !finite(input.hdl) || !finite(input.triglycerides)) return null;
  const divisor = input.unit === 'mg/dL' ? 5 : 2.2;
  const tgLimit = input.unit === 'mg/dL' ? 400 : 4.5;
  if (input.triglycerides >= tgLimit) return null;
  const value = input.totalCholesterol - input.hdl - input.triglycerides / divisor;
  return { value: Number(value.toFixed(2)), note: 'Friedewald calculation' };
}

export function anionGap(input: CalculatorInputs): { value: number } | null {
  if (!finite(input.sodium) || !finite(input.chloride) || !finite(input.bicarbonate)) return null;
  return { value: Number((input.sodium - input.chloride - input.bicarbonate).toFixed(2)) };
}

/**
 * 2021 CKD-EPI creatinine equation, race-free.
 * Creatinine must be supplied as mg/dL or µmol/L. age is years.
 */
export function egfrCkdEpi2021(input: CalculatorInputs): { value: number } | null {
  if (!finite(input.creatinine) || !finite(input.age) || !input.sex) return null;
  const scr = input.unit === 'umol/L' ? input.creatinine / 88.4 : input.creatinine;
  if (scr <= 0 || input.age <= 0) return null;
  const female = input.sex === 'FEMALE';
  const k = female ? 0.7 : 0.9;
  const alpha = female ? -0.241 : -0.302;
  const ratio = scr / k;
  const value =
    142 *
    Math.pow(Math.min(ratio, 1), alpha) *
    Math.pow(Math.max(ratio, 1), -1.2) *
    Math.pow(0.9938, input.age) *
    (female ? 1.012 : 1);
  return { value: Number(value.toFixed(1)) };
}

export function correctedCalcium(input: CalculatorInputs): { value: number } | null {
  if (!finite(input.calcium) || !finite(input.albumin)) return null;
  if (input.unit === 'mg/dL') {
    return { value: Number((input.calcium + 0.8 * (4 - input.albumin)).toFixed(2)) };
  }
  return { value: Number((input.calcium + 0.02 * (40 - input.albumin)).toFixed(2)) };
}

export function agRatio(input: CalculatorInputs): { value: number } | null {
  if (!finite(input.albumin) || !finite(input.globulin) || input.globulin === 0) return null;
  return { value: Number((input.albumin / input.globulin).toFixed(2)) };
}

export function osmolality(input: CalculatorInputs): { value: number } | null {
  if (!finite(input.sodium) || !finite(input.glucose)) return null;
  if (input.unit === 'mg/dL') {
    if (!finite(input.bun)) return null;
    return { value: Number((2 * input.sodium + input.glucose / 18 + input.bun / 2.8).toFixed(1)) };
  }
  if (!finite(input.urea)) return null;
  return { value: Number((2 * input.sodium + input.glucose + input.urea).toFixed(1)) };
}

export function creatinineClearance(input: CalculatorInputs): { value: number } | null {
  if (
    !finite(input.urineCreatinine) ||
    !finite(input.urineVolumeMl) ||
    !finite(input.serumCreatinine) ||
    !finite(input.collectionHours) ||
    input.serumCreatinine <= 0 ||
    input.collectionHours <= 0
  ) {
    return null;
  }
  const minutes = input.collectionHours * 60;
  return {
    value: Number(
      ((input.urineCreatinine * input.urineVolumeMl) / (input.serumCreatinine * minutes)).toFixed(2),
    ),
  };
}

export function runCalculator(code: string, input: CalculatorInputs): { value: number; note?: string } | null {
  switch (code) {
    case 'LDL_FRIEDEWALD':
      return ldlFriedewald(input);
    case 'ANION_GAP':
      return anionGap(input);
    case 'EGFR_CKD_EPI':
      return egfrCkdEpi2021(input);
    case 'CORRECTED_CALCIUM':
      return correctedCalcium(input);
    case 'AG_RATIO':
      return agRatio(input);
    case 'OSMOLALITY':
      return osmolality(input);
    case 'CREATININE_CLEARANCE':
      return creatinineClearance(input);
    default:
      return null;
  }
}
