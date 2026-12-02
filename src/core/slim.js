/**
 * One-click smart slimming whitelist generator (`generateSlimWhitelist`).
 * Cuts 70%-85% of hidden Token Tax on bloated MCP servers while eliminating high-risk tools.
 */

import { estimateToolTokens, gradeTokenTax } from './tokenizer.js';

const DAILY_CORE_HINTS =
  /(get_file|read_file|write_file|edit_file|search|list_files|list_directory|create_pull_request|get_pull_request|list_issues|get_issue|create_issue|query|describe_table|list_tables|get_page|search_pages|get_channel|list_channels|navigate|snapshot|click|get_file_nodes|resolve|get_docs|get_issue_details|list_containers|get_logs)/i;

const ADMIN_OR_NOISE_HINTS =
  /(billing|invoice|subscription|organization|org_|enterprise|audit_log|webhook|secret|kms|iam|policy|role|permission|team_member|invite|delete|destroy|drop|purge|wipe|refund|payout|transfer|migrate|backup|restore|analytics|metrics_export|bulk_|batch_|legacy_|deprecated|debug_dump|telemetry)/i;

/**
 * Compact verbose tool description to reduce boilerplate token tax while preserving intent.
 * @param {string} desc
 */
function compactDescription(desc) {
  if (!desc || desc.length <= 160) return desc;
  const firstSentence = desc.split(/(?<=[.!?。！？])\s+/)[0] || desc;
  if (firstSentence.length >= 40 && firstSentence.length <= 180) {
    return firstSentence;
  }
  return `${desc.slice(0, 155).trim()}…`;
}

/**
 * Select recommended tools for a preset scenario.
 * @param {any[]} tools
 * @param {Map<string, any[]>} findingsByTool
 * @param {'daily_coding' | 'readonly_research' | 'least_privilege'} preset
 */
function pickToolsForPreset(tools, findingsByTool, preset) {
  const safeTools = tools.filter((t) => {
    const fs = findingsByTool.get(t.name) || [];
    return !fs.some((f) => f.severity === 'critical');
  });

  const pool = safeTools.length > 0 ? safeTools : tools;

  if (preset === 'least_privilege') {
    // Strictly read-only, zero critical/high findings, leanest 3–4 core tools
    const strictSafe = pool.filter((t) => {
      const fs = findingsByTool.get(t.name) || [];
      const hasHigh = fs.some((f) => f.severity === 'critical' || f.severity === 'high');
      return t.isReadOnlyLikely && !t.isDestructiveLikely && !hasHigh;
    });
    const candidates = (strictSafe.length > 0 ? strictSafe : pool)
      .slice()
      .sort((a, b) => {
        const aCore = DAILY_CORE_HINTS.test(a.name) ? 0 : 1;
        const bCore = DAILY_CORE_HINTS.test(b.name) ? 0 : 1;
        if (aCore !== bCore) return aCore - bCore;
        return a.totalTokens - b.totalTokens;
      });
    const cap = Math.max(1, Math.min(4, Math.ceil(tools.length * 0.16)));
    return new Set(candidates.slice(0, cap).map((t) => t.name));
  }

  if (preset === 'readonly_research') {
    const readOnly = pool.filter((t) => {
      const fs = findingsByTool.get(t.name) || [];
      const hasHigh = fs.some((f) => f.severity === 'critical' || f.severity === 'high');
      return t.isReadOnlyLikely && !t.isDestructiveLikely && !hasHigh && !ADMIN_OR_NOISE_HINTS.test(t.name);
    });
    const candidates = (readOnly.length > 0 ? readOnly : pool)
      .slice()
      .sort((a, b) => a.totalTokens - b.totalTokens);
    const cap = tools.length <= 6 ? Math.max(1, Math.min(4, candidates.length)) : Math.max(3, Math.min(8, Math.ceil(tools.length * 0.22)));
    return new Set(candidates.slice(0, cap).map((t) => t.name));
  }

  // daily_coding: keep core high-value non-destructive non-admin tools, capped ~20-25% on bloated servers
  const cleanCoding = pool.filter((t) => {
    const fs = findingsByTool.get(t.name) || [];
    const hasHigh = fs.some((f) => f.severity === 'critical' || f.severity === 'high');
    return !t.isDestructiveLikely && !hasHigh && !ADMIN_OR_NOISE_HINTS.test(t.name);
  });

  const ranked = (cleanCoding.length > 0 ? cleanCoding : pool).slice().sort((a, b) => {
    const aScore = (DAILY_CORE_HINTS.test(a.name) ? 0 : 2) + (a.isReadOnlyLikely ? 0 : 1);
    const bScore = (DAILY_CORE_HINTS.test(b.name) ? 0 : 2) + (b.isReadOnlyLikely ? 0 : 1);
    if (aScore !== bScore) return aScore - bScore;
    return a.totalTokens - b.totalTokens;
  });

  const cap =
    tools.length <= 6
      ? Math.max(1, Math.min(5, ranked.length))
      : Math.max(4, Math.min(10, Math.ceil(tools.length * 0.22)));

  return new Set(ranked.slice(0, cap).map((t) => t.name));
}

/**
 * Generate slimmed MCP tool whitelist and copy-ready configuration snippets.
 * @param {import('./types').AuditReport} report
 * @param {import('./types').SlimOptions} options
 */
export function generateSlimWhitelist(report, options) {
  const preset = options?.preset || 'daily_coding';
  const stripVerbose = Boolean(options?.stripVerboseDescriptions);
  const serverName = options?.serverName || report.serverName || 'mcp-server';

  const findingsByTool = new Map();
  for (const f of report.findings) {
    const list = findingsByTool.get(f.toolName) || [];
    list.push(f);
    findingsByTool.set(f.toolName, list);
  }

  let selectedSet;
  if (preset === 'custom' && Array.isArray(options?.selectedToolNames)) {
    selectedSet = new Set(options.selectedToolNames);
  } else if (preset === 'custom') {
    selectedSet = new Set(report.tools.map((t) => t.name));
  } else {
    selectedSet = pickToolsForPreset(report.tools, findingsByTool, preset);
  }

  const keptTools = [];
  const removedTools = [];
  const keptRawTools = [];

  report.tools.forEach((toolSummary, idx) => {
    if (selectedSet.has(toolSummary.name)) {
      const rawTool = report.rawTools[idx] || {
        name: toolSummary.name,
        description: toolSummary.description,
      };
      if (stripVerbose) {
        const compacted = {
          ...rawTool,
          description: compactDescription(String(rawTool.description || '')),
        };
        const recomputed = estimateToolTokens(compacted, idx);
        keptTools.push({
          ...recomputed,
          findingsCount: toolSummary.findingsCount,
          maxSeverity: toolSummary.maxSeverity,
        });
        keptRawTools.push(compacted);
      } else {
        keptTools.push(toolSummary);
        keptRawTools.push(rawTool);
      }
    } else {
      removedTools.push(toolSummary);
    }
  });

  const beforeTokens = report.totalTokens;
  const afterTokens = keptTools.reduce((sum, t) => sum + t.totalTokens, 0);
  const savedTokens = Math.max(0, beforeTokens - afterTokens);
  const savingsPercent =
    beforeTokens > 0 ? Number(((savedTokens / beforeTokens) * 100).toFixed(1)) : 0;

  const keptNames = new Set(keptTools.map((t) => t.name));
  const remainingFindings = report.findings.filter((f) => keptNames.has(f.toolName));
  const beforeHighRisks = report.findings.filter(
    (f) => f.severity === 'critical' || f.severity === 'high'
  ).length;
  const afterHighRisks = remainingFindings.filter(
    (f) => f.severity === 'critical' || f.severity === 'high'
  ).length;

  const slug = serverName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'mcp-server';

  const slimToolsJson = JSON.stringify(
    {
      serverName,
      preset,
      tokenSavings: {
        beforeTokens,
        afterTokens,
        savedTokens,
        savingsPercent: `${savingsPercent}%`,
      },
      allowedTools: keptTools.map((t) => t.name),
      tools: keptRawTools,
    },
    null,
    2
  );

  const ideConfigJson = JSON.stringify(
    {
      mcpServers: {
        [slug]: {
          includeTools: keptTools.map((t) => t.name),
          disabledTools: removedTools.map((t) => t.name),
        },
      },
    },
    null,
    2
  );

  const cliPolicyJson = JSON.stringify(
    {
      $schema: 'https://github.com/3566264817a-cyber/mcp-token-xray',
      server: slug,
      preset,
      maxTokens: Math.max(500, Math.ceil((afterTokens * 1.15) / 100) * 100),
      failOnHigh: true,
      allowTools: keptTools.map((t) => t.name),
    },
    null,
    2
  );

  return {
    preset,
    serverName,
    keptTools,
    removedTools,
    beforeTokens,
    afterTokens,
    savedTokens,
    savingsPercent,
    beforeGrade: report.tokenGrade,
    afterGrade: gradeTokenTax(afterTokens),
    beforeFindingsCount: report.findings.length,
    afterFindingsCount: remainingFindings.length,
    eliminatedHighRiskCount: Math.max(0, beforeHighRisks - afterHighRisks),
    slimToolsJson,
    ideConfigJson,
    cliPolicyJson,
  };
}
