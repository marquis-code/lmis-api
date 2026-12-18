export interface BackupRouteLike {
  primaryProfileId: string;
  backupProfileId: string;
  testCodes: string[];
  active: boolean;
}

export interface AnalyzerOutageLike {
  profileId: string;
  status: 'OPEN' | 'RESOLVED';
}

/**
 * Returns the configured backup profile only while the primary profile has an
 * open outage and a matching active route covers the requested test.
 */
export function resolveBackupProfile(
  primaryProfileId: string,
  testCode: string,
  routes: BackupRouteLike[],
  outages: AnalyzerOutageLike[],
): string | null {
  const down = outages.some(
    (outage) => outage.profileId === primaryProfileId && outage.status === 'OPEN',
  );
  if (!down) return null;
  const route = routes.find(
    (item) =>
      item.active &&
      item.primaryProfileId === primaryProfileId &&
      (item.testCodes.length === 0 ||
        item.testCodes.map((code) => code.toUpperCase()).includes(testCode.toUpperCase())),
  );
  return route?.backupProfileId ?? null;
}
