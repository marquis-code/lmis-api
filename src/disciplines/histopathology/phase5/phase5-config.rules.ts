export interface ChecklistField {
  code: string;
  label?: string;
  required?: boolean;
  naAllowed?: boolean;
  cannotDetermineAllowed?: boolean;
  reasonRequired?: boolean;
}

export interface ChecklistSchema {
  sections?: Array<{ code: string; title?: string; fields?: ChecklistField[] }>;
}

export function allChecklistFields(schema: ChecklistSchema | null | undefined): ChecklistField[] {
  return (schema?.sections ?? []).flatMap((section) => section.fields ?? []);
}

export function licenceActivationBlock(config: {
  type: string;
  source?: string | null;
  licenceConfirmed?: boolean;
}): string | null {
  if (config.type !== 'CHECKLIST') return null;
  if (!['ICCR', 'RCPATH', 'CAP_PLUGIN'].includes(String(config.source))) return null;
  if (!config.licenceConfirmed) return 'Licence confirmation is required before this checklist can be activated.';
  return null;
}

export function validateChecklistValues(
  schema: ChecklistSchema | null | undefined,
  values: Record<string, unknown> | undefined,
): { valid: boolean; missing: string[]; errors: string[] } {
  const missing: string[] = [];
  const errors: string[] = [];
  for (const field of allChecklistFields(schema)) {
    const entry = values?.[field.code] as
      | { value?: unknown; notApplicable?: boolean; cannotBeDetermined?: boolean; reason?: string }
      | undefined;
    const hasValue = entry && (entry.value !== undefined && entry.value !== null && entry.value !== '');
    if (hasValue) continue;
    if (entry?.notApplicable && field.naAllowed) {
      if (!entry.reason) errors.push(`${field.code}: a reason is required for not applicable`);
      continue;
    }
    if (entry?.cannotBeDetermined && field.cannotDetermineAllowed) {
      if (!entry.reason) errors.push(`${field.code}: a reason is required for cannot be determined`);
      continue;
    }
    if (field.required) missing.push(field.code);
  }
  return { valid: missing.length === 0 && errors.length === 0, missing, errors };
}
