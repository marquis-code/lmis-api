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
