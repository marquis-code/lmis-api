export interface ReportContextLike {
  contextBound?: boolean;
  checklistVersion?: number | null;
  stagingEdition?: string | null;
  codingEdition?: string | null;
}

export function reportContextMissing(report: ReportContextLike): string[] {
  const missing: string[] = [];
  if (!report.contextBound) missing.push('checklist context');
  if (!report.checklistVersion) missing.push('checklist version');
  if (!report.stagingEdition) missing.push('staging edition');
  if (!report.codingEdition) missing.push('coding edition');
  return missing;
}

export function contextDisplay(report: ReportContextLike): string | null {
  return report.contextBound === false ? 'Issued before checklist versioning' : null;
}
