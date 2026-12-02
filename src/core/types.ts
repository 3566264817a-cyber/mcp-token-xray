export type HealthGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type RiskCategory =
  | 'tool_poisoning'
  | 'credential_access'
  | 'shell_injection'
  | 'data_exfiltration'
  | 'tool_shadowing'
  | 'unbounded_input'
  | 'privilege_escalation'
  | 'supply_chain_drift';

export type InputFormat =
  | 'mcp_tools_list_rpc'
  | 'mcp_tools_object'
  | 'mcp_tools_array'
  | 'mcp_config_json';

export interface McpToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
  openWorldHint?: boolean;
  title?: string;
}

export interface JsonSchemaProperty {
  type?: string | string[];
  description?: string;
  enum?: unknown[];
  pattern?: string;
  maxLength?: number;
  maxItems?: number;
  items?: JsonSchemaProperty;
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
  default?: unknown;
  [key: string]: unknown;
}

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: {
    type?: string;
    properties?: Record<string, JsonSchemaProperty>;
    required?: string[];
    additionalProperties?: boolean;
    [key: string]: unknown;
  };
  annotations?: McpToolAnnotations;
  [key: string]: unknown;
}

export interface McpServerConfigEntry {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  url?: string;
  tools?: McpTool[];
  disabledTools?: string[];
  includeTools?: string[];
  [key: string]: unknown;
}

export interface EvidenceLocation {
  /** Canonical reproducible path with 1-based line number, e.g. schema.tools[2].description:L4 */
  path: string;
  /** Logical path without line suffix, e.g. schema.tools[2].description */
  fieldPath: string;
  line: number;
  column: number;
  matchedText: string;
  snippet: string;
  contextLines: Array<{
    lineNumber: number;
    text: string;
    isMatchLine: boolean;
  }>;
}

export interface SecurityFinding {
  id: string;
  ruleId: string;
  category: RiskCategory;
  severity: Severity;
  toolName: string;
  toolIndex: number;
  titleZh: string;
  titleEn: string;
  explanationZh: string;
  explanationEn: string;
  remediationZh: string;
  remediationEn: string;
  evidence: EvidenceLocation;
}

export interface SecurityRuleDefinition {
  ruleId: string;
  category: RiskCategory;
  defaultSeverity: Severity;
  titleZh: string;
  titleEn: string;
  summaryZh: string;
  summaryEn: string;
  examplePattern: string;
  remediationZh: string;
  remediationEn: string;
}

export interface ToolTokenBreakdown {
  index: number;
  name: string;
  description: string;
  nameTokens: number;
  descriptionTokens: number;
  schemaTokens: number;
  overheadTokens: number;
  totalTokens: number;
  paramCount: number;
  bloatRatio: number;
  grade: HealthGrade;
  isReadOnlyLikely: boolean;
  isDestructiveLikely: boolean;
  findingsCount: number;
  maxSeverity: Severity | null;
}

export interface MultiTurnCostEstimate {
  pct128k: number;
  pct200k: number;
  turns20: number;
  turns50: number;
  turns100: number;
  /** Reference uncached input cost at $3/1M tokens (Sonnet-class) for 50 turns */
  usd50TurnsStandard: number;
  /** Reference uncached input cost at $15/1M tokens (Opus-class) for 50 turns */
  usd50TurnsFlagship: number;
  /** Reference cached input cost at $0.30/1M tokens (90% cache hit) for 50 turns */
  usd50TurnsCached: number;
}

export interface ConfigServerSummary {
  name: string;
  command: string;
  args: string[];
  envKeys: string[];
  inlineToolCount: number;
  matchedCatalogId?: string;
}

export interface AuditReport {
  serverName: string;
  inputFormat: InputFormat;
  formattedSource: string;
  sourceLineCount: number;
  toolCount: number;
  totalTokens: number;
  avgTokensPerTool: number;
  tokenGrade: HealthGrade;
  securityScore: number;
  securityLevel: 'safe' | 'caution' | 'warning' | 'critical';
  overallGrade: HealthGrade;
  costs: MultiTurnCostEstimate;
  tools: ToolTokenBreakdown[];
  rawTools: McpTool[];
  findings: SecurityFinding[];
  severityCounts: Record<Severity, number>;
  categoryCounts: Partial<Record<RiskCategory, number>>;
  configServers: ConfigServerSummary[];
  auditedAt: string;
}

export type SlimPreset =
  | 'daily_coding'
  | 'readonly_research'
  | 'least_privilege'
  | 'custom';

export interface SlimOptions {
  preset: SlimPreset;
  selectedToolNames?: string[];
  stripVerboseDescriptions?: boolean;
  serverName?: string;
}

export interface SlimResult {
  preset: SlimPreset;
  serverName: string;
  keptTools: ToolTokenBreakdown[];
  removedTools: ToolTokenBreakdown[];
  beforeTokens: number;
  afterTokens: number;
  savedTokens: number;
  savingsPercent: number;
  beforeGrade: HealthGrade;
  afterGrade: HealthGrade;
  beforeFindingsCount: number;
  afterFindingsCount: number;
  eliminatedHighRiskCount: number;
  slimToolsJson: string;
  ideConfigJson: string;
  cliPolicyJson: string;
}
