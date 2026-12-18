import { BadRequestException } from '@nestjs/common';
import type { ResultValue } from '@lims/shared';

/**
 * Choose the critical analyte for a call-back without guessing.
 * Multiple critical values require an explicit analyte key.
 */
export function resolveCriticalCallbackAnalyte(
  values: ResultValue[],
  requested?: string,
): { analyteKey: string | null; matched: ResultValue | null } {
  const criticalValues = values.filter((value) => value.critical);
  if (criticalValues.length === 0) {
    throw new BadRequestException('This result has no critical value.');
  }
  const requestedKey = requested?.trim();
  if (requestedKey) {
    const matched = values.find((value) => value.analyteKey === requestedKey);
    if (!matched || !matched.critical) {
      throw new BadRequestException('The selected analyte is not a critical value on this result.');
    }
    return { analyteKey: matched.analyteKey, matched };
  }
  if (criticalValues.length > 1) {
    throw new BadRequestException('Specify which critical analyte this call-back concerns.');
  }
  return { analyteKey: criticalValues[0]!.analyteKey, matched: criticalValues[0]! };
}
