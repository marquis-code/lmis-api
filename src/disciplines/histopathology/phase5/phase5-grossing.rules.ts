export interface GrossTemplateLike {
  requiredFields?: string[];
  blockLabelSuggestions?: string[];
  blockCountSuggestion?: number | null;
  specialHandling?: string[];
}

export interface GrossData {
  [key: string]: unknown;
}

export function missingGrossFields(template: GrossTemplateLike, data: GrossData, grossDescription?: string | null): string[] {
  const missing: string[] = [];
  for (const field of template.requiredFields ?? []) {
    if (field === 'grossDescription') {
      if (!grossDescription?.trim()) missing.push(field);
      continue;
    }
    const value = data[field];
    if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
      missing.push(field);
    }
  }
  return missing;
}

export function buildTemplateSnapshot(template: {
  code: string; name: string; specimenType: string; requiredFields?: string[];
  picklists?: unknown; measurementSchema?: unknown; cassetteKey?: string | null;
  photoRequired?: boolean; specialHandling?: string[]; blockLabelSuggestions?: string[];
  blockCountSuggestion?: number | null;
}) {
  return {
    code: template.code,
    name: template.name,
    specimenType: template.specimenType,
    requiredFields: template.requiredFields ?? [],
    picklists: template.picklists ?? {},
    measurementSchema: template.measurementSchema ?? null,
    cassetteKey: template.cassetteKey ?? null,
    photoRequired: template.photoRequired ?? false,
    specialHandling: template.specialHandling ?? [],
    blockLabelSuggestions: template.blockLabelSuggestions ?? [],
    blockCountSuggestion: template.blockCountSuggestion ?? null,
  };
}

export function buildSpecialHandlingTasks(types: string[]) {
  return [...new Set(types)].map((type) => ({ type, status: 'PENDING' }));
}

export function validateMeasurements(
  measurementSchema: { dimensions?: Array<{ key: string; unit: string }>; weight?: { key: string; unit: string } } | null | undefined,
  data: Record<string, unknown> | undefined,
): string[] {
  const errors: string[] = [];
  if (!measurementSchema) return errors;
  const measurements = (data?.measurements ?? {}) as Record<string, { value?: unknown; unit?: unknown }>;
  const entries = [
    ...(measurementSchema.dimensions ?? []),
    ...(measurementSchema.weight ? [measurementSchema.weight] : []),
  ];
  for (const entry of entries) {
    const value = measurements[entry.key];
    if (!value) {
      errors.push(`${entry.key}: measurement is required`);
      continue;
    }
    if (typeof value.value !== 'number' || !Number.isFinite(value.value)) {
      errors.push(`${entry.key}: value must be a finite number`);
    }
    if (String(value.unit ?? '') !== entry.unit) errors.push(`${entry.key}: unit must be ${entry.unit}`);
  }
  return errors;
}
