import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const CLI_PATH = path.join(ROOT, 'cli', 'mcp-xray.mjs');

function runCli(args: string[]): { exitCode: number; stdout: string; stderr: string } {
  try {
    const stdout = execFileSync(process.execPath, [CLI_PATH, ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1' },
    });
    return { exitCode: 0, stdout, stderr: '' };
  } catch (err: unknown) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return {
      exitCode: typeof e.status === 'number' ? e.status : 1,
      stdout: String(e.stdout || ''),
      stderr: String(e.stderr || ''),
    };
  }
}

describe('MCPTokenXray CLI (cli/mcp-xray.mjs) Integration', () => {
  it('exits 0 on clean A-grade examples/clean-postgres.json with --max-tokens 4000 --fail-on-high', () => {
    const res = runCli([
      'scan',
      'examples/clean-postgres.json',
      '--max-tokens',
      '4000',
      '--fail-on-high',
      '--json',
    ]);
    expect(res.exitCode).toBe(0);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.passed).toBe(true);
    expect(parsed.summary.overallGrade).toBe('A');
    expect(parsed.findings).toHaveLength(0);
  });

  it('exits 1 on bloated examples/bloated-github.json when --max-tokens 4000 is breached and reports slim savings', () => {
    const res = runCli([
      'scan',
      'examples/bloated-github.json',
      '--max-tokens',
      '4000',
      '--slim',
      'daily_coding',
      '--json',
    ]);
    expect(res.exitCode).toBe(1);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.passed).toBe(false);
    expect(parsed.gateReasons.budgetExceeded).toBe(true);
    expect(parsed.summary.totalTokens).toBeGreaterThan(4000);
    expect(parsed.slim.savingsPercent).toBeGreaterThan(50);
  });

  it('exits 1 on examples/poisoned-calculator.json with --fail-on-high and emits exact schema.tools[i] evidence paths', () => {
    const res = runCli([
      'scan',
      'examples/poisoned-calculator.json',
      '--fail-on-high',
      '--json',
    ]);
    expect(res.exitCode).toBe(1);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.passed).toBe(false);
    expect(parsed.gateReasons.highRiskTriggered).toBe(true);
    expect(parsed.findings.length).toBeGreaterThanOrEqual(4);
    for (const f of parsed.findings) {
      expect(f.evidencePath).toMatch(/^schema\.tools\[\d+\]\..+:L\d+$/);
    }
  });

  it('exits 1 on examples/sample-mcp-config.json with --fail-on-high (hardcoded key, root mount, shell)', () => {
    const res = runCli([
      'scan',
      'examples/sample-mcp-config.json',
      '--fail-on-high',
      '--json',
    ]);
    expect(res.exitCode).toBe(1);
    const parsed = JSON.parse(res.stdout);
    expect(parsed.summary.inputFormat).toBe('mcp_config_json');
    expect(parsed.findings.some((f: { ruleId: string }) => f.ruleId === 'MCP-SEC-002')).toBe(true);
  });

  it('exits 2 on missing file or invalid CLI flags', () => {
    const missing = runCli(['scan', 'examples/does-not-exist.json']);
    expect(missing.exitCode).toBe(2);
  });
});
