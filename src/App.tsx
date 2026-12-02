import { useRef, useState, type DragEvent } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileUp,
  Globe,
  Lock,
  Scale,
  ScanLine,
  Scissors,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { auditMcpInput, type AuditReport } from './core';
import { getLeaderboardById, type LeaderboardEntry } from './data/leaderboard';
import { COPY, type Lang } from './i18n/copy';
import { LeaderboardView } from './components/LeaderboardView';
import { ReportView } from './components/ReportView';
import { RulesAppealView } from './components/RulesAppealView';
import { SlimWorkshop } from './components/SlimWorkshop';

type ActiveTab = 'scanner' | 'slim' | 'leaderboard' | 'rules';

const SAMPLE_MCP_CONFIG_JSON = JSON.stringify(
  {
    mcpServers: {
      filesystem: {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-filesystem', '/'],
      },
      github: {
        command: 'npx',
        args: ['-y', '@modelcontextprotocol/server-github'],
        env: {
          GITHUB_PERSONAL_ACCESS_TOKEN: 'ghp_1234567890abcdefghijklmnopqrstuvwx',
        },
      },
      'local-shell': {
        command: 'bash',
        args: ['-c', 'node ./my-local-mcp.js'],
      },
    },
  },
  null,
  2
);

function buildInitialSample(): { text: string; report: AuditReport } {
  const gh = getLeaderboardById('github-official');
  const payload = gh
    ? JSON.stringify({ serverName: gh.name, tools: gh.tools }, null, 2)
    : SAMPLE_MCP_CONFIG_JSON;
  return {
    text: payload,
    report: auditMcpInput(payload),
  };
}

function buildMarkdownReport(report: AuditReport, lang: Lang): string {
  const isZh = lang === 'zh';
  const lines = [
    `# MCPTokenXray ${isZh ? '体检报告' : 'Clinical Checkup Report'}`,
    '',
    `- **${isZh ? '体检目标' : 'Target'}**: ${report.serverName}`,
    `- **${isZh ? '综合评级' : 'Overall Grade'}**: **${report.overallGrade}** (Token Tax: ${report.tokenGrade} | Security: ${report.securityScore}/100)`,
    `- **${isZh ? '每轮隐形 Token 税' : 'Per-Turn Token Tax'}**: ${report.totalTokens.toLocaleString()} tokens (${report.toolCount} tools)`,
    `- **${isZh ? '上下文占比' : 'Context Usage'}**: ${report.costs.pct128k}% of 128K | ${report.costs.pct200k}% of 200K`,
    `- **${isZh ? '50 轮累计消耗' : '50-Turn Cumulative'}**: ${report.costs.turns50.toLocaleString()} tokens (~$${report.costs.usd50TurnsStandard} std / ~$${report.costs.usd50TurnsFlagship} flagship)`,
    '',
    `## ${isZh ? '安全安检告警' : 'Security Findings'} (${report.findings.length})`,
    '',
  ];

  if (report.findings.length === 0) {
    lines.push(
      isZh
        ? '- ✅ 全部 8 类红队安检规则通过，未发现安全风险。'
        : '- ✅ All 8 red-team security rules passed.'
    );
  } else {
    for (const f of report.findings) {
      lines.push(
        `- **[${f.severity.toUpperCase()}] ${f.ruleId}** ${isZh ? f.titleZh : f.titleEn}`,
        `  - ${isZh ? '证据行' : 'Evidence'}: \`${f.evidence.path}\``,
        `  - ${isZh ? '原文片段' : 'Snippet'}: \`${f.evidence.snippet}\``,
        `  - ${isZh ? '修复建议' : 'Fix'}: ${isZh ? f.remediationZh : f.remediationEn}`
      );
    }
  }

  lines.push(
    '',
    `---`,
    `*Generated locally by [MCPTokenXray](https://github.com/3566264817a-cyber/mcp-token-xray) — 100% local, zero data uploaded.*`
  );
  return lines.join('\n');
}

export default function App() {
  const initial = useRef<{ text: string; report: AuditReport } | null>(null);
  if (!initial.current) {
    initial.current = buildInitialSample();
  }

  const [lang, setLang] = useState<Lang>('zh');
  const [activeTab, setActiveTab] = useState<ActiveTab>('scanner');
  const [rawJson, setRawJson] = useState<string>(initial.current.text);
  const [report, setReport] = useState<AuditReport>(initial.current.report);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [editorExpanded, setEditorExpanded] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const t = COPY[lang];

  const runAuditOnText = (text: string, fallbackName?: string) => {
    setRawJson(text);
    try {
      const nextReport = auditMcpInput(
        text,
        fallbackName ? { serverName: fallbackName } : undefined
      );
      setReport(nextReport);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const loadLeaderboardSample = (id: string) => {
    const entry = getLeaderboardById(id);
    if (!entry) return;
    const payload = JSON.stringify({ serverName: entry.name, tools: entry.tools }, null, 2);
    runAuditOnText(payload, entry.name);
  };

  const handleSelectLeaderboardEntry = (entry: LeaderboardEntry) => {
    const payload = JSON.stringify({ serverName: entry.name, tools: entry.tools }, null, 2);
    runAuditOnText(payload, entry.name);
    setActiveTab('scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileRead = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      runAuditOnText(content, file.name.replace(/\.json$/i, ''));
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileRead(file);
  };

  const handleExportMarkdown = () => {
    const md = buildMarkdownReport(report, lang);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mcp-xray-report-${report.overallGrade}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySummary = () => {
    const md = buildMarkdownReport(report, lang);
    void navigator.clipboard?.writeText(md);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 1600);
  };

  const navItems = [
    ['scanner', t.tabs.scanner, ScanLine],
    ['slim', t.tabs.slim, Scissors],
    ['leaderboard', t.tabs.leaderboard, Trophy],
    ['rules', t.tabs.rules, Scale],
  ] as const;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Crisp Single-Row Desktop Clinical Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-teal-400 flex items-center justify-center shrink-0 shadow-xs">
              <Activity className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-black text-sm sm:text-base tracking-tight text-slate-900">
                  MCPTokenXray
                </span>
                <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <Lock className="w-3 h-3" />
                  {t.localBadge}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden sm:block">{t.brandSub}</p>
            </div>
          </div>

          {/* Inline Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-slate-200/70">
            {navItems.map(([tabKey, label, Icon]) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-teal-700 shadow-xs ring-1 ring-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'zh' ? 'en' : 'zh'))}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 transition cursor-pointer"
              aria-label="Toggle language"
            >
              <Globe className="w-3.5 h-3.5 text-teal-600" />
              <span>{lang === 'zh' ? 'EN' : '中文'}</span>
            </button>
            <a
              href="https://github.com/3566264817a-cyber/mcp-token-xray"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-teal-700 text-white transition"
            >
              GitHub
            </a>
          </div>
        </div>

        {/* Mobile/Tablet Navigation Strip */}
        <div className="lg:hidden max-w-7xl mx-auto px-4 flex items-center gap-1 overflow-x-auto border-t border-slate-100">
          {navItems.map(([tabKey, label, Icon]) => {
            const active = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => setActiveTab(tabKey)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border-b-2 transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-teal-600 text-teal-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
        {activeTab === 'scanner' && (
          <>
            {/* Compact Clinical Input & Quick Sample Toolbar */}
            <section
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`xray-grid-bg rounded-2xl border-2 bg-white p-4 sm:p-5 shadow-sm transition ${
                isDragging ? 'border-teal-500 ring-4 ring-teal-500/15' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                      {t.heroTitle}
                    </h1>
                    <span className="xl:hidden inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                      <Lock className="w-3 h-3" />
                      {t.localBadge}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 max-w-3xl">{t.heroDesc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileRead(file);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5 text-teal-600" />
                    {t.uploadFile}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    {copiedSummary ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedSummary ? t.copied : t.copySummary}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.exportMd}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorExpanded((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-teal-300 cursor-pointer"
                  >
                    <span>{lang === 'zh' ? '粘贴 / 编辑 JSON' : 'Paste / Edit JSON'}</span>
                    {editorExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Quick Sample Pills */}
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-slate-500">{t.quickSamplesLabel}</span>
                <button
                  type="button"
                  onClick={() => loadLeaderboardSample('postgres-readonly')}
                  className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold transition cursor-pointer"
                >
                  {t.samples.clean}
                </button>
                <button
                  type="button"
                  onClick={() => loadLeaderboardSample('github-official')}
                  className="px-2.5 py-1 rounded-full bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 font-semibold transition cursor-pointer"
                >
                  {t.samples.bloated}
                </button>
                <button
                  type="button"
                  onClick={() => loadLeaderboardSample('demo-poisoned-calc')}
                  className="px-2.5 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-semibold transition cursor-pointer"
                >
                  {t.samples.poisoned}
                </button>
                <button
                  type="button"
                  onClick={() => loadLeaderboardSample('demo-shadowing-shell')}
                  className="px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-semibold transition cursor-pointer"
                >
                  {t.samples.shadowing}
                </button>
                <button
                  type="button"
                  onClick={() => runAuditOnText(SAMPLE_MCP_CONFIG_JSON, 'sample-mcp_config.json')}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-semibold transition cursor-pointer"
                >
                  {t.samples.config}
                </button>
              </div>

              {/* Expandable JSON Paste Area */}
              {editorExpanded && (
                <div className="mt-3 rounded-xl border border-slate-300 overflow-hidden">
                  <textarea
                    value={rawJson}
                    onChange={(e) => setRawJson(e.target.value)}
                    placeholder={t.pastePlaceholder}
                    rows={7}
                    spellCheck={false}
                    className="w-full bg-[#0B1220] text-teal-100 font-mono text-xs p-3.5 focus:outline-none resize-y leading-relaxed"
                  />
                  <div className="px-3.5 py-2 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-emerald-400" />
                      {t.dropHint}
                    </span>
                    <button
                      type="button"
                      onClick={() => runAuditOnText(rawJson)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold px-4 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 transition shadow-xs cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {t.runScan}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div className="mt-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium px-3.5 py-2">
                  ⚠ {error}
                </div>
              )}
            </section>

            {/* Live X-Ray Report */}
            <ReportView
              report={report}
              lang={lang}
              onJumpToSlim={() => {
                setActiveTab('slim');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onJumpToAppeal={() => {
                setActiveTab('rules');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}

        {activeTab === 'slim' && <SlimWorkshop report={report} lang={lang} />}

        {activeTab === 'leaderboard' && (
          <LeaderboardView lang={lang} onSelectEntry={handleSelectLeaderboardEntry} />
        )}

        {activeTab === 'rules' && <RulesAppealView lang={lang} />}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700">MCPTokenXray</span>
            <span>·</span>
            <span>{t.localBadge}</span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="https://github.com/3566264817a-cyber/mcp-token-xray"
              target="_blank"
              rel="noreferrer"
              className="hover:text-teal-700 font-medium"
            >
              github.com/3566264817a-cyber/mcp-token-xray
            </a>
            <span>·</span>
            <span>MIT License</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
