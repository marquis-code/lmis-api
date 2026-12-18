export type CalculatorCode =
  | 'LDL_FRIEDEWALD'
  | 'ANION_GAP'
  | 'EGFR_CKD_EPI'
  | 'CORRECTED_CALCIUM'
  | 'AG_RATIO'
  | 'OSMOLALITY'
  | 'CREATININE_CLEARANCE';

export interface CalculatorDefinition {
  code: CalculatorCode;
  name: string;
  version: string;
  requiresClinicalSignOff: boolean;
  inputs: string[];
  units: string[];
}

export const CALCULATORS: CalculatorDefinition[] = [
  { code: 'LDL_FRIEDEWALD', name: 'LDL cholesterol (Friedewald)', version: '1', requiresClinicalSignOff: true, inputs: ['totalCholesterol', 'hdl', 'triglycerides'], units: ['mmol/L or mg/dL'] },
  { code: 'ANION_GAP', name: 'Anion gap', version: '1', requiresClinicalSignOff: true, inputs: ['sodium', 'chloride', 'bicarbonate'], units: ['mmol/L'] },
  { code: 'EGFR_CKD_EPI', name: 'eGFR (CKD-EPI 2021, race-free)', version: '1', requiresClinicalSignOff: true, inputs: ['creatinine', 'age', 'sex'], units: ['mg/dL or µmol/L', 'years'] },
  { code: 'CORRECTED_CALCIUM', name: 'Corrected calcium', version: '1', requiresClinicalSignOff: true, inputs: ['calcium', 'albumin'], units: ['mmol/L or mg/dL'] },
  { code: 'AG_RATIO', name: 'Albumin/globulin ratio', version: '1', requiresClinicalSignOff: true, inputs: ['albumin', 'globulin'], units: ['g/dL or g/L'] },
  { code: 'OSMOLALITY', name: 'Serum osmolality', version: '1', requiresClinicalSignOff: true, inputs: ['sodium', 'glucose', 'urea'], units: ['mmol/L or mg/dL'] },
  { code: 'CREATININE_CLEARANCE', name: 'Creatinine clearance', version: '1', requiresClinicalSignOff: true, inputs: ['urineCreatinine', 'urineVolumeMl', 'serumCreatinine', 'collectionHours'], units: ['mg/dL', 'mL', 'hours'] },
];
