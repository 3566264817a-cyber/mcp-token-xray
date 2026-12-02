import type { AuditReport, SlimOptions, SlimResult } from './types';

export declare function generateSlimWhitelist(
  report: AuditReport,
  options?: Partial<SlimOptions>
): SlimResult;
