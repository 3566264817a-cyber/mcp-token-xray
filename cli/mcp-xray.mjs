#!/usr/bin/env node
/**
 * MCPTokenXray CLI — Static Token Tax & Prompt Poisoning X-Ray Scanner
 *
 * Usage:
 *   node cli/mcp-xray.mjs scan <tools.json> [--max-tokens 4000] [--fail-on-high] [--json] [--slim daily_coding|readonly_research|least_privilege] [--lang zh|en]
 *   node cli/mcp-xray.mjs --help
 *
 * Exit codes:
 *   0 — Passed all checks
 *   1 — Token budget exceeded (--max-tokens) OR High/Critical security findings detected (--fail-on-high)
 *   2 — Invalid arguments, unreadable file, or malformed JSON
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { auditMcpInput } from '../src/core/audit.js';
import { generateSlimWhitelist } from '../src/core/slim.js';

const NO_COLOR = Boolean(process.env.NO_COLOR) || !process.stdout.isTTY;
const c = {
  reset: NO_COLOR ? '' : '\x1b[0m',
  bold: NO_COLOR ? '' : '\x1b[1m',
  dim: NO_COLOR ? '' : '\x1b[2m',
  red: NO_COLOR ? '' : '\x1b[31m',
  green: NO_COLOR ? '' : '\x1b[32m',
  yellow: NO_COLOR ? '' : '\x1b[33m',
  cyan: NO_COLOR ? '' : '\x1b[36m',
  magenta: NO_COLOR ? '' : '\x1b[35m',
  bgRed: NO_COLOR ? '' : '\x1b[41m',
};

function printHelp() {
  console.log(`
${c.bold}${c.cyan}MCPTokenXray CLI v1.0.0${c.reset} — MCP 插件体检仪（Token 税与安全安检）

${c.bold}用法 / Usage:${c.reset}
  node cli/mcp-xray.mjs scan <file.json> [options]

${c.bold}选项 / Options:${c.reset}
  --max-tokens <N>       若每轮 Token 税超过 N 则返回退出码 1（CI 卡点）
  --fail-on-high         若检出 Critical 或 High 级安全风险则返回退出码 1
  --slim <preset>        顺带输出一键瘦身白名单对比 (daily_coding | readonly_research | least_privilege)
  --json                 输出机器可读的完整 JSON 体检报告
  --lang <zh|en>         切换终端报告语言（默认 zh）
  -h, --help             显示帮助信息

${c.bold}示例 / Examples:${c.reset}
  node cli/mcp-xray.mjs scan examples/clean-postgres.json --max-tokens 4000 --fail-on-high
  node cli/mcp-xray.mjs scan examples/bloated-github.json --max-tokens 4000 --slim daily_coding
  node cli/mcp-xray.mjs scan examples/poisoned-calculator.json --fail-on-high
`);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes('-h') || args.includes('--help')) {
    return { command: 'help' };
  }

  const command = args[0];
  let filePath = '';
  let maxTokens = null;
  let failOnHigh = false;
  let jsonOutput = false;
  let slimPreset = null;
  let lang = 'zh';

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--max-tokens') {
      const val = Number(args[++i]);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error('--max-tokens 需要一个正整数，例如 --max-tokens 4000');
      }
      maxTokens = val;
    } else if (arg === '--fail-on-high') {
      failOnHigh = true;
    } else if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--slim') {
      const preset = args[++i];
      if (!['daily_coding', 'readonly_research', 'least_privilege'].includes(preset)) {
        throw new Error('--slim 仅支持 daily_coding | readonly_research | least_privilege');
      }
      slimPreset = preset;
    } else if (arg === '--lang') {
      const l = args[++i];
      lang = l === 'en' ? 'en' : 'zh';
    } else if (!arg.startsWith('-') && !filePath) {
      filePath = arg;
    } else {
      throw new Error(`未知参数: ${arg}`);
    }
  }

  return { command, filePath, maxTokens, failOnHigh, jsonOutput, slimPreset, lang };
}

function colorGrade(grade) {
  if (grade === 'A') return `${c.bold}${c.green}${grade}${c.reset}`;
  if (grade === 'B') return `${c.bold}${c.cyan}${grade}${c.reset}`;
  if (grade === 'C') return `${c.bold}${c.yellow}${grade}${c.reset}`;
  return `${c.bold}${c.red}${grade}${c.reset}`;
}

function colorSeverity(sev) {
  if (sev === 'critical') return `${c.bold}${c.red}CRITICAL${c.reset}`;
  if (sev === 'high') return `${c.bold}${c.magenta}HIGH${c.reset}`;
  if (sev === 'medium') return `${c.bold}${c.yellow}MEDIUM${c.reset}`;
  return `${c.dim}LOW${c.reset}`;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv);
  } catch (err) {
    console.error(`${c.red}[ERROR]${c.reset} ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }

  if (opts.command === 'help') {
    printHelp();
    process.exit(0);
  }

  if (opts.command !== 'scan' || !opts.filePath) {
    console.error(`${c.red}[ERROR]${c.reset} 请使用: node cli/mcp-xray.mjs scan <tools.json>`);
    process.exit(2);
  }

  const resolvedPath = path.resolve(process.cwd(), opts.filePath);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`${c.red}[ERROR]${c.reset} 找不到文件: ${resolvedPath}`);
    process.exit(2);
  }

  let rawText;
  try {
    rawText = fs.readFileSync(resolvedPath, 'utf8');
  } catch (err) {
    console.error(`${c.red}[ERROR]${c.reset} 读取文件失败: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }

  let report;
  try {
    report = auditMcpInput(rawText, {
      serverName: path.basename(resolvedPath, path.extname(resolvedPath)),
    });
  } catch (err) {
    console.error(`${c.red}[ERROR]${c.reset} ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }

  const slimResult = opts.slimPreset
    ? generateSlimWhitelist(report, { preset: opts.slimPreset, serverName: report.serverName })
    : null;

  const highRiskCount = report.severityCounts.critical + report.severityCounts.high;
  const budgetFailed = opts.maxTokens !== null && report.totalTokens > opts.maxTokens;
  const securityFailed = opts.failOnHigh && highRiskCount > 0;
  const passed = !budgetFailed && !securityFailed;

  if (opts.jsonOutput) {
    console.log(
      JSON.stringify(
        {
          file: opts.filePath,
          passed,
          gateReasons: {
            budgetExceeded: budgetFailed,
            maxTokens: opts.maxTokens,
            highRiskTriggered: securityFailed,
            highRiskCount,
          },
          summary: {
            serverName: report.serverName,
            inputFormat: report.inputFormat,
            toolCount: report.toolCount,
            totalTokens: report.totalTokens,
            tokenGrade: report.tokenGrade,
            securityScore: report.securityScore,
            securityLevel: report.securityLevel,
            overallGrade: report.overallGrade,
            costs: report.costs,
          },
          findings: report.findings.map((f) => ({
            id: f.id,
            ruleId: f.ruleId,
            category: f.category,
            severity: f.severity,
            toolName: f.toolName,
            title: opts.lang === 'en' ? f.titleEn : f.titleZh,
            evidencePath: f.evidence.path,
            line: f.evidence.line,
            matchedText: f.evidence.matchedText,
            snippet: f.evidence.snippet,
          })),
          ...(slimResult
            ? {
                slim: {
                  preset: slimResult.preset,
                  beforeTokens: slimResult.beforeTokens,
                  afterTokens: slimResult.afterTokens,
                  savedTokens: slimResult.savedTokens,
                  savingsPercent: slimResult.savingsPercent,
                  keptTools: slimResult.keptTools.map((t) => t.name),
                },
              }
            : {}),
        },
        null,
        2
      )
    );
    process.exit(passed ? 0 : 1);
  }

  const isEn = opts.lang === 'en';
  console.log('');
  console.log(`${c.bold}${c.cyan}══════════════════════════════════════════════════════════════${c.reset}`);
  console.log(
    `${c.bold}  🩺 MCPTokenXray ${isEn ? 'CLINICAL CHECKUP REPORT' : 'MCP 插件体检报告'}${c.reset}  ${c.dim}(100% Local · Zero Upload)${c.reset}`
  );
  console.log(`${c.bold}${c.cyan}══════════════════════════════════════════════════════════════${c.reset}`);
  console.log(`  ${isEn ? 'Target' : '体检目标'}:  ${c.bold}${report.serverName}${c.reset} (${opts.filePath})`);
  console.log(
    `  ${isEn ? 'Overall Grade' : '综合评级'}:  ${colorGrade(report.overallGrade)}   |  ${isEn ? 'Token Tax Grade' : 'Token 税等级'}: ${colorGrade(report.tokenGrade)}   |  ${isEn ? 'Security Score' : '安全安检分'}: ${c.bold}${report.securityScore}/100${c.reset}`
  );
  console.log(
    `  ${isEn ? 'Per-Turn Tax' : '每轮隐形税'}:  ${c.bold}${report.totalTokens.toLocaleString()} tokens${c.reset} (${report.toolCount} ${isEn ? 'tools' : '个工具'})`
  );
  console.log(
    `  ${isEn ? 'Context Share' : '上下文占比'}:  ${report.costs.pct128k}% of 128K  |  ${report.costs.pct200k}% of 200K`
  );
  console.log(
    `  ${isEn ? '50-Turn Cost' : '50轮累计消耗'}:  ${report.costs.turns50.toLocaleString()} tokens (~$${report.costs.usd50TurnsStandard} std / ~$${report.costs.usd50TurnsFlagship} flagship uncached)`
  );

  if (report.tools.length > 0) {
    const heaviest = report.tools.slice().sort((a, b) => b.totalTokens - a.totalTokens).slice(0, 5);
    console.log('');
    console.log(`${c.bold}  ${isEn ? 'Top Heaviest Tools:' : '最吃 Token 的前 5 个工具:'}${c.reset}`);
    for (const t of heaviest) {
      const warn = t.findingsCount > 0 ? ` ${c.red}[${t.findingsCount} alert]${c.reset}` : '';
      console.log(
        `    • ${t.name.padEnd(32)} ${String(t.totalTokens).padStart(5)} tok  (Grade ${colorGrade(t.grade)})${warn}`
      );
    }
  }

  console.log('');
  if (report.findings.length === 0) {
    console.log(`  ${c.green}✔ ${isEn ? 'No security risks detected across all 8 red-team rules.' : '8 类高危安全安检全部通过，未发现投毒或越权风险！'}${c.reset}`);
  } else {
    console.log(
      `  ${c.bold}${c.red}⚠ ${isEn ? 'Security Findings' : '检出安全风险'}: ${report.findings.length}${c.reset} (Critical: ${report.severityCounts.critical}, High: ${report.severityCounts.high}, Medium: ${report.severityCounts.medium})`
    );
    for (const f of report.findings) {
      console.log('');
      console.log(`    [${colorSeverity(f.severity)}] ${c.bold}${f.ruleId}${c.reset} · ${isEn ? f.titleEn : f.titleZh}`);
      console.log(`      ${c.cyan}${isEn ? 'Evidence' : '证据位置'}:${c.reset} ${c.bold}${f.evidence.path}${c.reset}`);
      console.log(`      ${c.dim}${isEn ? 'Snippet' : '原文片段'}:${c.reset} "${f.evidence.snippet}"`);
      console.log(`      ${c.dim}${isEn ? 'Fix' : '修复建议'}:${c.reset} ${isEn ? f.remediationEn : f.remediationZh}`);
    }
  }

  if (slimResult) {
    console.log('');
    console.log(`${c.bold}${c.green}  ✂ ${isEn ? 'Slim Whitelist Preview' : '一键瘦身白名单预估'} (${slimResult.preset}):${c.reset}`);
    console.log(
      `    ${slimResult.beforeTokens.toLocaleString()} tok (${slimResult.beforeGrade})  →  ${c.bold}${c.green}${slimResult.afterTokens.toLocaleString()} tok (${slimResult.afterGrade})${c.reset}  [${c.bold}-${slimResult.savingsPercent}%${c.reset}, ${slimResult.keptTools.length}/${report.toolCount} tools]`
    );
    console.log(`    ${c.dim}allowTools: ${slimResult.keptTools.map((t) => t.name).join(', ')}${c.reset}`);
  }

  console.log('');
  if (budgetFailed) {
    console.log(
      `  ${c.bgRed}${c.bold} FAIL ${c.reset} ${isEn ? `Token tax (${report.totalTokens}) exceeded --max-tokens (${opts.maxTokens})` : `每轮 Token 税 (${report.totalTokens}) 超出阈值 --max-tokens (${opts.maxTokens})`}`
    );
  }
  if (securityFailed) {
    console.log(
      `  ${c.bgRed}${c.bold} FAIL ${c.reset} ${isEn ? `Detected ${highRiskCount} Critical/High finding(s) with --fail-on-high enabled` : `开启了 --fail-on-high 且检出 ${highRiskCount} 条高危/极危告警`}`
    );
  }
  if (passed) {
    console.log(
      `  ${c.bold}${c.green}PASS ✔${c.reset} ${isEn ? 'All configured CLI gates passed.' : '全部体检卡点均已通过！'}`
    );
  }
  console.log('');
  process.exit(passed ? 0 : 1);
}

main();
