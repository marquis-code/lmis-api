import mongoose from 'mongoose';
import { LEGACY_BLOCK_STATUS_MAP } from '../disciplines/histopathology/phase5/phase5-block-state';

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required. This dry-run never writes.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  const db = mongoose.connection.db;
  if (!db) throw new Error('No database connection.');
  const blocks = await db.collection('blocks').find({}).toArray();
  const byStatus: Record<string, number> = {};
  const byTarget: Record<string, number> = {};
  const preserveLegacy: Record<string, number> = {};
  let review = 0;
  for (const block of blocks) {
    const status = String(block.status ?? 'UNKNOWN');
    byStatus[status] = (byStatus[status] ?? 0) + 1;
    const target = LEGACY_BLOCK_STATUS_MAP[status] ?? 'UNMAPPED';
    byTarget[target] = (byTarget[target] ?? 0) + 1;
    if (['STAINED', 'WITH_PATHOLOGIST', 'REPORTED'].includes(status)) preserveLegacy[status] = (preserveLegacy[status] ?? 0) + 1;
    if (target === 'REVIEW' || target === 'UNMAPPED') review += 1;
  }
  const names = await db.listCollections().toArray();
  const openRecutActions = names.some((c) => c.name === 'histopathology_block_actions')
    ? await db.collection('histopathology_block_actions').countDocuments({ actionType: 'RECUT', status: { $in: ['REQUESTED', 'IN_PROGRESS'] } })
    : 0;
  const signedReports = await db.collection('reports').countDocuments({ status: { $in: ['SIGNED_OUT', 'AMENDED'] } });
  console.log(JSON.stringify({
    dryRun: true,
    database: db.databaseName,
    blockCount: blocks.length,
    byExistingStatus: byStatus,
    byMappedStatus: byTarget,
    oldStatusesToPreserveOnSlideOrReport: preserveLegacy,
    pendingRecutActionsToKeepOpen: openRecutActions,
    blocksNeedingReview: review,
    signedReportsUntouched: signedReports,
    mapping: LEGACY_BLOCK_STATUS_MAP,
  }, null, 2));
  await mongoose.disconnect();
}
main().catch((error) => { console.error(error); process.exit(1); });
