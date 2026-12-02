import type { ParsedMcpInput } from './parser';
import type {
  RiskCategory,
  SecurityFinding,
  SecurityRuleDefinition,
  Severity,
} from './types';

export declare const SECURITY_RULES_CATALOG: SecurityRuleDefinition[];

export declare function runSecurityAudit(parsed: ParsedMcpInput): SecurityFinding[];

export declare function computeSecurityScore(findings: SecurityFinding[]): {
  securityScore: number;
  securityLevel: 'safe' | 'caution' | 'warning' | 'critical';
  severityCounts: Record<Severity, number>;
  categoryCounts: Partial<Record<RiskCategory, number>>;
};
