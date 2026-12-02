import type { AuditReport } from './types';

export declare function auditMcpInput(
  rawInput: string | Record<string, unknown> | unknown[],
  options?: { serverName?: string }
): AuditReport;
