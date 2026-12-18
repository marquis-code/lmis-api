import { resolveBackupProfile } from './backup-route';

const routes = [
  { primaryProfileId: 'CHEM-1', backupProfileId: 'CHEM-BACKUP', testCodes: ['EUC', 'LFT'], active: true },
  { primaryProfileId: 'CHEM-1', backupProfileId: 'OTHER', testCodes: [], active: false },
];
const down = [{ profileId: 'CHEM-1', status: 'OPEN' as const }];

describe('analyzer backup route resolution', () => {
  it('returns the backup only when the primary is down and the test is routed', () => {
    expect(resolveBackupProfile('CHEM-1', 'EUC', routes, down)).toBe('CHEM-BACKUP');
    expect(resolveBackupProfile('CHEM-1', 'CRP', routes, down)).toBeNull();
  });

  it('does not reroute while the primary is available', () => {
    expect(resolveBackupProfile('CHEM-1', 'EUC', routes, [])).toBeNull();
  });

  it('ignores resolved outages and inactive routes', () => {
    expect(
      resolveBackupProfile('CHEM-1', 'EUC', routes, [{ profileId: 'CHEM-1', status: 'RESOLVED' }]),
    ).toBeNull();
    expect(
      resolveBackupProfile('CHEM-1', 'EUC', routes.map((route) => ({ ...route, active: false })), down),
    ).toBeNull();
  });
});
