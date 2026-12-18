export interface SerumIndexLimit {
  analyteKey?: string;
  serumIndexLimits?: {
    hemolysisGrade?: number;
    icterusGrade?: number;
    lipemiaGrade?: number;
    action?: 'ALLOW' | 'FLAG' | 'BLOCK' | 'DILUTE';
  };
}

export interface InterferenceGrades {
  hemolysisGrade: number;
  icterusGrade: number;
  lipemiaGrade: number;
}

const RANK: Record<string, number> = { ALLOW: 0, FLAG: 1, DILUTE: 2, BLOCK: 3 };

/**
 * Honours the strictest configured action across a test's analyte configs.
 */
export function evaluateSerumIndices(
  configs: SerumIndexLimit[],
  grades: InterferenceGrades,
): { action: 'ALLOW' | 'FLAG' | 'DILUTE' | 'BLOCK'; reasons: string[] } {
  let action: 'ALLOW' | 'FLAG' | 'DILUTE' | 'BLOCK' = 'ALLOW';
  const reasons: string[] = [];
  for (const config of configs) {
    const limit = config.serumIndexLimits;
    if (!limit) continue;
    const analyte = config.analyteKey ?? 'analyte';
    if (limit.hemolysisGrade !== undefined && grades.hemolysisGrade > limit.hemolysisGrade) {
      reasons.push(`${analyte}: hemolysis grade ${grades.hemolysisGrade} exceeds ${limit.hemolysisGrade}`);
    }
    if (limit.icterusGrade !== undefined && grades.icterusGrade > limit.icterusGrade) {
      reasons.push(`${analyte}: icterus grade ${grades.icterusGrade} exceeds ${limit.icterusGrade}`);
    }
    if (limit.lipemiaGrade !== undefined && grades.lipemiaGrade > limit.lipemiaGrade) {
      reasons.push(`${analyte}: lipemia grade ${grades.lipemiaGrade} exceeds ${limit.lipemiaGrade}`);
    }
    if (reasons.length > 0 && limit.action && RANK[limit.action] > RANK[action]) {
      action = limit.action;
    }
  }
  return { action, reasons };
}
