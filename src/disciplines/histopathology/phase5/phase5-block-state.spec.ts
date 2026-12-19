import { assertBlockTransition, canTransitionBlock } from './phase5-block-state';

describe('Phase 5 block state machine', () => {
  it('allows retrieval, levels/recuts and re-embed', () => {
    expect(canTransitionBlock('ARCHIVED', 'CUT')).toBe(true);
    expect(canTransitionBlock('CUT', 'CUT')).toBe(true);
    expect(canTransitionBlock('CUT', 'EMBEDDED')).toBe(true);
  });
  it('rejects illegal transitions', () => {
    expect(canTransitionBlock('RECEIVED', 'EMBEDDED')).toBe(false);
    expect(canTransitionBlock('ARCHIVED', 'PROCESSING')).toBe(false);
    expect(() => assertBlockTransition('RECEIVED', 'PROCESSING')).toThrow('Illegal block transition');
  });
  it('handles aborted processing into reprocess', () => {
    expect(canTransitionBlock('PROCESSING', 'REPROCESS')).toBe(true);
    expect(canTransitionBlock('REPROCESS', 'PROCESSING')).toBe(true);
  });
});
