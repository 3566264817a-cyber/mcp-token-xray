import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Scissors,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from 'lucide-react';
import { generateSlimWhitelist, type AuditReport, type SlimPreset } from '../core';
import { COPY, type Lang } from '../i18n/copy';
import { GradeStamp } from './GradeStamp';

interface SlimWorkshopProps {
  report: AuditReport;
  lang: Lang;
}

export function SlimWorkshop({ report, lang }: SlimWorkshopProps) {
  const t = COPY[lang];
  const [preset, setPreset] = useState<SlimPreset>('daily_coding');
  const [stripVerbose, setStripVerbose] = useState(false);
  const [customSelection, setCustomSelection] = useState<string[] | null>(null);
  const [outputTab, setOutputTab] = useState<'ide' | 'tools' | 'cli'>('ide');
  const [copied, setCopied] = useState(false);

  const slim = useMemo(() => {
    return generateSlimWhitelist(report, {
      preset,
      selectedToolNames: preset === 'custom' ? customSelection ?? undefined : undefined,
      stripVerboseDescriptions: stripVerbose,
      serverName: report.serverName,
    });
  }, [report, preset, customSelection, stripVerbose]);

  const keptSet = useMemo(() => new Set(slim.keptTools.map((x) => x.name)), [slim.keptTools]);

  const handleToggleTool = (toolName: string) => {
    const current = new Set(keptSet);
    if (current.has(toolName)) {
      current.delete(toolName);
    } else {
      current.add(toolName);
    }
    setPreset('custom');
    setCustomSelection(Array.from(current));
  };

  const activeJson =
    outputTab === 'ide'
      ? slim.ideConfigJson
      : outputTab === 'tools'
      ? slim.slimToolsJson
      : slim.cliPolicyJson;

  const handleCopy = () => {
    void navigator.clipboard?.writeText(activeJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownload = () => {
    const blob = new Blob([activeJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mcp-xray-slim-${outputTab}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (report.toolCount === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600">
        <Scissors className="w-8 h-8 mx-auto text-teal-600 mb-3" />
        <p className="font-semibold text-slate-800">
          {lang === 'zh'
            ? '当前扫描结果不含工具数组（如纯 mcp_config.json）。请先在「即时体检台」加载含 tools[] 的 MCP 样本或切换至「24款红黑榜」任选一个插件！'
            : 'Current input has no inline tools[] array. Load a tools/list JSON sample in the Scanner or pick any server from the Leaderboard.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Presets */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Scissors className="w-5 h-5 text-teal-600" />
              {t.slimTitle} — <span className="text-teal-700">{report.serverName}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">{t.slimSubtitle}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(['daily_coding', 'readonly_research', 'least_privilege', 'custom'] as const).map(
            (key) => {
              const active = preset === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (key === 'custom') {
                      setCustomSelection(Array.from(keptSet));
                    }
                    setPreset(key);
                  }}
                  className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    active
                      ? 'border-teal-600 bg-teal-50/80 ring-2 ring-teal-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="font-bold text-sm text-slate-900 flex items-center justify-between">
                    <span>{t.presets[key].title}</span>
                    {active && <Sparkles className="w-4 h-4 text-teal-600" />}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {t.presets[key].desc}
                  </p>
                </button>
              );
            }
          )}
        </div>

        <label className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={stripVerbose}
            onChange={(e) => setStripVerbose(e.target.checked)}
            className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          {t.stripVerboseLabel}
        </label>
      </section>

      {/* Dramatic Before vs After Comparison Card */}
      <section className="rounded-2xl bg-slate-900 text-white p-6 shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5 items-center">
          <div className="bg-slate-800/70 rounded-xl p-4 border border-slate-700">
            <div className="text-xs text-slate-400">{t.beforeSlim}</div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-2xl font-black font-mono text-rose-300">
                {slim.beforeTokens.toLocaleString()}
              </span>
              <GradeStamp grade={slim.beforeGrade} size="sm" />
            </div>
          </div>

          <div className="bg-teal-950/60 rounded-xl p-4 border border-teal-500/40">
            <div className="text-xs text-teal-300">{t.afterSlim}</div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-2xl font-black font-mono text-emerald-300">
                {slim.afterTokens.toLocaleString()}
              </span>
              <GradeStamp grade={slim.afterGrade} size="sm" />
            </div>
          </div>

          <div className="bg-emerald-950/60 rounded-xl p-4 border border-emerald-500/40">
            <div className="text-xs text-emerald-300 flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5" />
              {t.savedLabel}
            </div>
            <div className="text-3xl font-black font-mono text-emerald-400 mt-1">
              -{slim.savingsPercent}%
            </div>
            <div className="text-[11px] text-emerald-200/80 mt-0.5">
              -{slim.savedTokens.toLocaleString()} tok / turn
            </div>
          </div>

          <div className="bg-slate-800/70 rounded-xl p-4 border border-slate-700">
            <div className="text-xs text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
              {t.keptCount} / {t.eliminatedHighRisk}
            </div>
            <div className="text-2xl font-black font-mono text-white mt-1">
              {slim.keptTools.length} / {report.toolCount}
            </div>
            <div className="text-[11px] text-teal-300 mt-0.5">
              {t.eliminatedHighRisk}: {slim.eliminatedHighRiskCount}
            </div>
          </div>
        </div>

        {/* Visual comparison bars */}
        <div className="mt-5 space-y-2">
          <div className="flex items-center gap-3 text-xs">
            <span className="w-16 text-slate-400 font-mono">BEFORE</span>
            <div className="flex-1 h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div className="h-full bg-rose-500/90 w-full" />
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="w-16 text-emerald-300 font-mono font-bold">AFTER</span>
            <div className="flex-1 h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-500"
                style={{
                  width: `${
                    slim.beforeTokens > 0
                      ? Math.max(2, Math.round((slim.afterTokens / slim.beforeTokens) * 100))
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Split: Tool Toggle List + Export JSON */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-sm text-slate-800">
              {t.keptCount}: {slim.keptTools.length} / {report.toolCount}
            </span>
            <div className="flex gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setPreset('custom');
                  setCustomSelection(report.tools.map((x) => x.name));
                }}
                className="px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                {t.selectAll}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreset('custom');
                  setCustomSelection(
                    report.tools
                      .filter((x) => x.maxSeverity !== 'critical' && x.maxSeverity !== 'high')
                      .map((x) => x.name)
                  );
                }}
                className="px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                {t.selectSafeOnly}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreset('custom');
                  setCustomSelection([]);
                }}
                className="px-2 py-1 rounded bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                {t.clearAll}
              </button>
            </div>
          </div>

          <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100">
            {report.tools.map((tool) => {
              const checked = keptSet.has(tool.name);
              return (
                <label
                  key={`${tool.index}-${tool.name}`}
                  className={`flex items-start gap-3 px-4 py-2.5 cursor-pointer transition ${
                    checked ? 'bg-teal-50/40' : 'hover:bg-slate-50 opacity-75'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleTool(tool.name)}
                    className="mt-1 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-xs font-bold text-slate-900 truncate">
                        {tool.name}
                      </code>
                      <span className="font-mono text-xs text-slate-600 shrink-0">
                        {tool.totalTokens} tok
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      {tool.isReadOnlyLikely && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 rounded">
                          {t.tagReadOnly}
                        </span>
                      )}
                      {tool.isDestructiveLikely && (
                        <span className="text-[10px] bg-rose-100 text-rose-800 px-1.5 rounded">
                          {t.tagDestructive}
                        </span>
                      )}
                      {tool.findingsCount > 0 && (
                        <span className="text-[10px] bg-rose-600 text-white px-1.5 rounded font-bold">
                          ⚠ {tool.findingsCount} alert
                        </span>
                      )}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-[#0B1220] text-slate-100 overflow-hidden shadow-sm flex flex-col">
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5 text-xs">
              {(
                [
                  ['ide', 'mcp_config.json'],
                  ['tools', 'slim-tools.json'],
                  ['cli', 'cli-policy.json'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setOutputTab(tabKey)}
                  className={`px-2.5 py-1 rounded font-mono transition cursor-pointer ${
                    outputTab === tabKey
                      ? 'bg-teal-500 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs bg-slate-800 hover:bg-slate-700 text-teal-300 px-2.5 py-1 rounded cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? t.copied : t.copyJson}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 text-xs bg-teal-600 hover:bg-teal-500 text-white px-2.5 py-1 rounded cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {t.downloadJson}
              </button>
            </div>
          </div>

          <pre className="p-4 font-mono text-xs text-teal-100/95 overflow-auto flex-1 max-h-[460px] leading-relaxed">
            {activeJson}
          </pre>
        </div>
      </div>
    </div>
  );
}
