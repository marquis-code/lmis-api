export const BLOCK_STATES = [
  'RECEIVED',
  'GROSSED',
  'DECALCIFYING',
  'PROCESSING',
  'PROCESSED',
  'EMBEDDED',
  'CUT',
  'ARCHIVED',
  'REPROCESS',
] as const;
export type BlockState = (typeof BLOCK_STATES)[number];

export const BLOCK_TRANSITIONS: Record<BlockState, BlockState[]> = {
  RECEIVED: ['GROSSED'],
  GROSSED: ['DECALCIFYING', 'PROCESSING'],
  DECALCIFYING: ['PROCESSING'],
  PROCESSING: ['PROCESSED', 'REPROCESS'],
  PROCESSED: ['EMBEDDED'],
  EMBEDDED: ['CUT'],
  CUT: ['CUT', 'EMBEDDED', 'ARCHIVED'],
  ARCHIVED: ['CUT'],
  REPROCESS: ['PROCESSING'],
};

export const LEGACY_TO_STATE: Record<string, string> = {
  ACCESSIONED: 'RECEIVED',
  STAINED: 'CUT',
  WITH_PATHOLOGIST: 'CUT',
  REPORTED: 'CUT',
  RECUT_REQUESTED: 'CUT',
};

export function canonicalBlockState(value: string): string {
  return LEGACY_TO_STATE[value] ?? value;
}

export function canTransitionBlock(from: string, to: string): boolean {
  return (BLOCK_TRANSITIONS[canonicalBlockState(from) as BlockState] ?? []).includes(canonicalBlockState(to) as BlockState);
}

export function assertBlockTransition(from: string, to: string): void {
  if (!canTransitionBlock(from, to)) {
    throw new Error(`Illegal block transition: ${from} -> ${to}`);
  }
}

export const LEGACY_BLOCK_STATUS_MAP: Record<string, string> = {
  ACCESSIONED: 'RECEIVED',
  GROSSED: 'GROSSED',
  PROCESSING: 'PROCESSING',
  EMBEDDED: 'EMBEDDED',
  CUT: 'CUT',
  STAINED: 'CUT',
  WITH_PATHOLOGIST: 'CUT',
  REPORTED: 'CUT',
  ARCHIVED: 'ARCHIVED',
  RECUT_REQUESTED: 'CUT',
  REJECTED: 'REVIEW',
};
