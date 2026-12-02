import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Scissors,
} from 'lucide-react';
import type { AuditReport, SecurityFinding, Severity } from '../core';
import { COPY, type Lang } from '../i18n/copy';
import { GradeStamp } from './GradeStamp';

interface ReportViewProps {
  report: AuditReport;
  lang: Lang;
  onJumpToSlim: () => void;
  onJumpToAppeal: () => void;
}

const SEV_BADGE: Record<Severity, string> = {
  critical: 'bg-rose-600 text-white',
  high: 'bg-orange-500 text-white',
  medium: 'bg-amber-500 text-slate-950',
  low: 'bg-slate-200 text-slate-700',
};

function renderHighlightedLine(text: string, matchedText: string) {
  if (!matchedText) return text;
  const idx = text.toLowerCase().indexOf(matchedText.toLowerCase());
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const hit = text.slice(idx, idx + matchedText.length);
  const after = text.slice(idx + matchedText.length);
  return (
    <>
      {before}
      <mark className="bg-rose-500/35 text-rose-100 px-1 py-0.5 rounded font-semibold ring-1 ring-rose-400/70">
        {hit}
      </mark>
      {after}
    </>
  );
}

function FindingCard({
  finding,
  lang,
  onJumpToAppeal,
}: {
  finding: SecurityFinding;
  lang: Lang;
  onJumpToAppeal: () => void;
}) {
  const t = COPY[lang];
  const [copiedPath, setCopiedPath] = useState(false);

  const copyEvidence = () => {
    void navigator.clipboard?.writeText(
      `${finding.ruleId} [${finding.severity.toUpperCase()}] ${finding.evidence.path}\n"${finding.evidence.snippet}"`
    );
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 1500);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
      <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded-full tracking-wide ${SEV_BADGE[finding.severity]}`}
          >
            {finding.severity}
          </span>
          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-200/80 text-slate-700">
            {finding.ruleId}
          </span>
          <h4 className="font-bold text-slate-900 text-sm">
            {lang === 'zh' ? finding.titleZh : finding.titleEn}
          </h4>
        </div>
        <button
          type="button"
          onClick={copyEvidence}
          className="inline-flex items-center gap-1.5 font-mono text-xs bg-slate-900 text-teal-300 hover:bg-slate-800 px-2.5 py-1 rounded-md transition cursor-pointer"
          title={t.evidencePathLabel}
        >
          <FileCode2 className="w-3.5 h-3.5 text-teal-400" />
          <span>{finding.evidence.path}</span>
          {copiedPath ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3 h-3 text-slate-400" />
          )}
        </button>
      </div>

      {/* Dark X-Ray Evidence Box */}
      <div className="bg-[#0B1220] text-slate-200 px-4 py-3 font-mono text-xs overflow-x-auto border-b border-slate-800">
        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
          <span>
            {t.evidencePathLabel}: <span className="text-teal-300">{finding.evidence.path}</span>
          </span>
          <span className="text-rose-300">
            match: "{finding.evidence.matchedText.slice(0, 60)}"
          </span>
        </div>
        <div className="space-y-0.5">
          {finding.evidence.contextLines.map((cl) => (
            <div
              key={cl.lineNumber}
              className={`flex gap-3 px-2 py-0.5 rounded ${
                cl.isMatchLine ? 'bg-rose-950/70 border-l-2 border-rose-500 text-slate-100' : 'text-slate-400'
              }`}
            >
              <span className="select-none w-10 text-right shrink-0 text-slate-500">
                L{cl.lineNumber}
              </span>
              <span className="whitespace-pre-wrap break-all">
                {cl.isMatchLine
                  ? renderHighlightedLine(cl.text, finding.evidence.matchedText)
                  : cl.text}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 grid md:grid-cols-2 gap-4 text-sm">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-rose-700 mb-1">
            {t.whyDangerous}
          </div>
          <p className="text-slate-700 leading-relaxed">
            {lang === 'zh' ? finding.explanationZh : finding.explanationEn}
          </p>
        </div>
        <div className="bg-teal-50/70 border border-teal-200/80 rounded-lg p-3">
          <div className="text-xs font-bold uppercase tracking-wide text-teal-800 mb-1">
            {t.howToFix}
          </div>
          <p className="text-slate-800 leading-relaxed">
            {lang === 'zh' ? finding.remediationZh : finding.remediationEn}
          </p>
        </div>
      </div>

      <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span>
          Tool / Target: <code className="text-slate-700 font-semibold">{finding.toolName}</code>
        </span>
        <button
          type="button"
          onClick={onJumpToAppeal}
          className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-medium cursor-pointer"
        >
          <Scale className="w-3.5 h-3.5" />
          {t.appealLink}
        </button>
      </div>
    </div>
  );
}

export function ReportView({
  report,
  lang,
  onJumpToSlim,
  onJumpToAppeal,
}: ReportViewProps) {
  const t = COPY[lang];
  const [sevFilter, setSevFilter] = useState<'all' | Severity>('all');
  const [toolSort, setToolSort] = useState<'tokens' | 'alerts' | 'name'>('tokens');

  const filteredFindings =
    sevFilter === 'all'
      ? report.findings
      : report.findings.filter((f) => f.severity === sevFilter);

  const sortedTools = report.tools.slice().sort((a, b) => {
    if (toolSort === 'tokens') return b.totalTokens - a.totalTokens;
    if (toolSort === 'alerts') return b.findingsCount - a.findingsCount || b.totalTokens - a.totalTokens;
    return a.name.localeCompare(b.name);
  });

  const maxToolTokens = Math.max(1, ...report.tools.map((x) => x.totalTokens));
  const highRiskCount = report.severityCounts.critical + report.severityCounts.high;
  const barPct128k = Math.min(100, report.costs.pct128k);

  return (
    <div className="space-y-6">
      {/* Config notice if mcp_config.json with 0 inline tools */}
      {report.inputFormat === 'mcp_config_json' && report.toolCount === 0 && (
        <div className="rounded-xl border border-teal-300 bg-teal-50/80 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-teal-950 text-sm">{t.configNoticeTitle}</h3>
            <p className="text-xs text-teal-900/90 mt-1 leading-relaxed">{t.configNoticeDesc}</p>
            {report.configServers.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {report.configServers.map((s) => (
                  <span
                    key={s.name}
                    className="font-mono text-xs bg-white border border-teal-200 px-2 py-0.5 rounded text-teal-900"
                  >
                    {s.name}: {s.command} {s.args.join(' ')}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clinical Summary Card */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-teal-300 uppercase tracking-wider">
              <span>CLINICAL X-RAY LAB SHEET</span>
              <span>•</span>
              <span>{report.inputFormat}</span>
              <span>•</span>
              <span>{report.sourceLineCount} lines</span>
            </div>
            <h2 className="text-xl font-bold mt-1">{report.serverName}</h2>
          </div>

          {report.toolCount > 0 && (
            <button
              type="button"
              onClick={onJumpToSlim}
              className="inline-flex items-center gap-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm px-4 py-2 rounded-lg transition shadow-sm cursor-pointer"
            >
              <Scissors className="w-4 h-4" />
              {t.goSlimCta}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Grade Stamps */}
            <div className="lg:col-span-4 flex items-center justify-around bg-slate-50 rounded-xl border border-slate-200/80 p-4">
              <GradeStamp grade={report.overallGrade} size="lg" label={t.overallGrade} />
              <div className="h-14 w-px bg-slate-200" />
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2.5">
                  <GradeStamp grade={report.tokenGrade} size="sm" />
                  <div>
                    <div className="text-[11px] text-slate-500 font-medium">{t.tokenGrade}</div>
                    <div className="text-xs font-bold text-slate-800">
                      {report.toolCount} tools
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black border ${
                      report.securityScore >= 85
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-400'
                        : report.securityScore >= 60
                        ? 'bg-amber-50 text-amber-700 border-amber-400'
                        : 'bg-rose-50 text-rose-700 border-rose-500'
                    }`}
                  >
                    {report.securityScore}
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500 font-medium">{t.securityScore}</div>
                    <div className="text-xs font-bold text-slate-800">
                      {highRiskCount > 0
                        ? `${highRiskCount} High/Crit`
                        : t.zeroRisks}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Vital Metrics */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
                <div className="text-xs text-slate-500 font-medium">{t.perTurnTax}</div>
                <div className="text-2xl font-black text-slate-900 mt-1 font-mono">
                  {report.totalTokens.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  avg {report.avgTokensPerTool} / tool
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
                <div className="text-xs text-slate-500 font-medium">{t.context128k}</div>
                <div
                  className={`text-2xl font-black mt-1 font-mono ${
                    report.costs.pct128k >= 10
                      ? 'text-rose-600'
                      : report.costs.pct128k >= 5
                      ? 'text-amber-600'
                      : 'text-teal-700'
                  }`}
                >
                  {report.costs.pct128k}%
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {t.context200k}: {report.costs.pct200k}%
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
                <div className="text-xs text-slate-500 font-medium">{t.turns50}</div>
                <div className="text-2xl font-black text-slate-900 mt-1 font-mono">
                  {(report.costs.turns50 / 1000).toFixed(1)}k
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  ~${report.costs.usd50TurnsStandard} / ~${report.costs.usd50TurnsFlagship}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 bg-white">
                <div className="text-xs text-slate-500 font-medium">{t.highRiskAlerts}</div>
                <div
                  className={`text-2xl font-black mt-1 font-mono ${
                    highRiskCount > 0
                      ? 'text-rose-600'
                      : report.findings.length > 0
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                  }`}
                >
                  {report.findings.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  C:{report.severityCounts.critical} H:{report.severityCounts.high} M:{report.severityCounts.medium}
                </div>
              </div>
            </div>
          </div>

          {/* 128K Context Window Tax Ruler */}
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between text-xs mb-1.5 gap-2">
              <span className="font-semibold text-slate-700">{t.perTurnHint}</span>
              <span className="font-mono text-slate-600">
                {report.totalTokens.toLocaleString()} / 128,000 tokens ({report.costs.pct128k}%)
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
              <div
                className={`h-full transition-all duration-500 ${
                  report.costs.pct128k >= 10
                    ? 'bg-gradient-to-r from-orange-500 to-rose-600'
                    : report.costs.pct128k >= 5
                    ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                }`}
                style={{ width: `${Math.max(report.totalTokens > 0 ? 1.5 : 0, barPct128k)}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-2">{t.refPricingNote}</p>
          </div>
        </div>
      </section>

      {/* Red-Team Security Findings */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {report.findings.length > 0 ? (
              <ShieldAlert className="w-5 h-5 text-rose-600" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            )}
            <h3 className="text-base font-bold text-slate-900">{t.securitySectionTitle}</h3>
          </div>

          {report.findings.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs">
              {(['all', 'critical', 'high', 'medium'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSevFilter(sev)}
                  className={`px-2.5 py-1 rounded-full font-semibold transition cursor-pointer ${
                    sevFilter === sev
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {sev === 'all'
                    ? `${t.allSeverities} (${report.findings.length})`
                    : `${sev.toUpperCase()} (${report.severityCounts[sev]})`}
                </button>
              ))}
            </div>
          )}
        </div>

        {report.findings.length === 0 ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 flex items-center gap-3 text-emerald-900">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            <p className="text-sm font-medium">{t.securitySectionClean}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredFindings.map((f) => (
              <FindingCard
                key={f.id}
                finding={f}
                lang={lang}
                onJumpToAppeal={onJumpToAppeal}
              />
            ))}
          </div>
        )}
      </section>

      {/* Per-Tool Token Tax Breakdown */}
      {report.tools.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">
              {t.toolsSectionTitle} ({report.tools.length})
            </h3>
            <div className="flex items-center gap-2 text-xs">
              {(
                [
                  ['tokens', t.sortByTokens],
                  ['alerts', t.sortByAlerts],
                  ['name', t.sortByName],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setToolSort(key)}
                  className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                    toolSort === key
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">{t.colTool}</th>
                  <th className="py-2.5 px-4 w-64">{t.colComposition}</th>
                  <th className="py-2.5 px-4 text-right w-28">{t.colTokens}</th>
                  <th className="py-2.5 px-4 text-center w-20">{t.colGrade}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {sortedTools.map((tool) => {
                  const widthPct = Math.max(4, Math.round((tool.totalTokens / maxToolTokens) * 100));
                  const descPct = Math.round((tool.descriptionTokens / Math.max(1, tool.totalTokens)) * 100);
                  const schemaPct = Math.round((tool.schemaTokens / Math.max(1, tool.totalTokens)) * 100);
                  return (
                    <tr key={`${tool.index}-${tool.name}`} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <code className="font-semibold text-slate-900 text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                            {tool.name}
                          </code>
                          {tool.isReadOnlyLikely && (
                            <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                              {t.tagReadOnly}
                            </span>
                          )}
                          {tool.isDestructiveLikely && (
                            <span className="text-[10px] font-semibold bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded">
                              {t.tagDestructive}
                            </span>
                          )}
                          {tool.bloatRatio >= 2.2 && (
                            <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                              {t.tagBloat} {tool.bloatRatio}x
                            </span>
                          )}
                          {tool.findingsCount > 0 && (
                            <span className="text-[10px] font-bold bg-rose-600 text-white px-1.5 py-0.5 rounded">
                              ⚠ {tool.findingsCount}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                          {tool.description || '—'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="h-full flex"
                            style={{ width: `${widthPct}%` }}
                          >
                            <div
                              className="bg-teal-500 h-full"
                              style={{ width: `${descPct}%` }}
                              title={`Description: ${tool.descriptionTokens} tok`}
                            />
                            <div
                              className="bg-indigo-500 h-full"
                              style={{ width: `${schemaPct}%` }}
                              title={`Schema: ${tool.schemaTokens} tok`}
                            />
                            <div className="bg-slate-400 h-full flex-1" />
                          </div>
                        </div>
                        <div className="flex gap-2 text-[10px] font-mono text-slate-500 mt-1">
                          <span>name:{tool.nameTokens}</span>
                          <span className="text-teal-700">desc:{tool.descriptionTokens}</span>
                          <span className="text-indigo-700">schema:{tool.schemaTokens}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-800">
                        {tool.totalTokens.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <GradeStamp grade={tool.grade} size="sm" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
