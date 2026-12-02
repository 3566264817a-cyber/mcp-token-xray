/**
 * Main audit orchestrator combining JSON AST parsing, Token Tax metering,
 * and 8-category Red-Team Security scanning.
 */

import { parseMcpInput } from './parser.js';
import { computeSecurityScore, runSecurityAudit } from './security.js';
import {
  calculateMultiTurnCost,
  estimateToolTokens,
  gradeTokenTax,
} from './tokenizer.js';

const GRADE_ORDER = ['A', 'B', 'C', 'D', 'F'];

/**
 * Combine Token Tax grade and Security Risk level into an Overall Checkup Grade.
 * @param {'A'|'B'|'C'|'D'|'F'} tokenGrade
 * @param {'safe'|'caution'|'warning'|'critical'} securityLevel
 * @returns {'A'|'B'|'C'|'D'|'F'}
 */
function computeOverallGrade(tokenGrade, securityLevel) {
  if (securityLevel === 'critical') return 'F';
  let idx = GRADE_ORDER.indexOf(tokenGrade);
  if (securityLevel === 'warning') idx = Math.max(idx, 3); // at worst D
  else if (securityLevel === 'caution') idx = Math.min(4, Math.max(idx, 1));
  return GRADE_ORDER[idx];
}

/**
 * Audit any MCP tools/list JSON or mcp_config.json input.
 * @param {string | Record<string, any> | any[]} rawInput
 * @param {{ serverName?: string }} [options]
 */
export function auditMcpInput(rawInput, options = {}) {
  const parsed = parseMcpInput(rawInput, {
    fallbackServerName: options.serverName,
  });

  const findings = runSecurityAudit(parsed);
  const { securityScore, securityLevel, severityCounts, categoryCounts } =
    computeSecurityScore(findings);

  const severityRank = { critical: 4, high: 3, medium: 2, low: 1 };
  const toolFindingsMap = new Map();
  for (const f of findings) {
    const arr = toolFindingsMap.get(f.toolName) || [];
    arr.push(f);
    toolFindingsMap.set(f.toolName, arr);
  }

  const tools = parsed.toolEntries.map(({ tool }, idx) => {
    const breakdown = estimateToolTokens(tool, idx);
    const tFindings = toolFindingsMap.get(breakdown.name) || [];
    let maxSeverity = null;
    for (const f of tFindings) {
      if (!maxSeverity || severityRank[f.severity] > severityRank[maxSeverity]) {
        maxSeverity = f.severity;
      }
    }
    return {
      ...breakdown,
      findingsCount: tFindings.length,
      maxSeverity,
    };
  });

  const totalTokens = tools.reduce((sum, t) => sum + t.totalTokens, 0);
  const toolCount = tools.length;
  const avgTokensPerTool = toolCount > 0 ? Math.round(totalTokens / toolCount) : 0;
  const tokenGrade = gradeTokenTax(totalTokens);
  const overallGrade = computeOverallGrade(tokenGrade, securityLevel);
  const costs = calculateMultiTurnCost(totalTokens);

  const configServers = parsed.configEntries.map(({ name, config }) => ({
    name,
    command: String(config.command || config.url || 'unknown'),
    args: Array.isArray(config.args) ? config.args.map(String) : [],
    envKeys: config.env && typeof config.env === 'object' ? Object.keys(config.env) : [],
    inlineToolCount: Array.isArray(config.tools) ? config.tools.length : 0,
  }));

  return {
    serverName: options.serverName || parsed.serverName,
    inputFormat: parsed.inputFormat,
    formattedSource: parsed.formattedSource,
    sourceLineCount: parsed.sourceLines.length,
    toolCount,
    totalTokens,
    avgTokensPerTool,
    tokenGrade,
    securityScore,
    securityLevel,
    overallGrade,
    costs,
    tools,
    rawTools: parsed.toolEntries.map((e) => e.tool),
    findings,
    severityCounts,
    categoryCounts,
    configServers,
    auditedAt: new Date().toISOString(),
  };
}
