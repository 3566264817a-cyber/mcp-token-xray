import { useState } from 'react';
import { Check, Copy, ExternalLink, Scale, Shield, Terminal } from 'lucide-react';
import { SECURITY_RULES_CATALOG } from '../core';
import { COPY, type Lang } from '../i18n/copy';

interface RulesAppealViewProps {
  lang: Lang;
}

const CLI_SNIPPET = `# 1. 扫描干净的 Postgres 只读 MCP（返回退出码 0）
node cli/mcp-xray.mjs scan examples/clean-postgres.json --max-tokens 4000 --fail-on-high

# 2. 扫描臃肿的 GitHub 套件并预览一键瘦身（超标返回退出码 1）
node cli/mcp-xray.mjs scan examples/bloated-github.json --max-tokens 4000 --slim daily_coding

# 3. 扫描提示词投毒靶标样本（精确打印 schema.tools[i].description:L# 并返回退出码 1）
node cli/mcp-xray.mjs scan examples/poisoned-calculator.json --fail-on-high`;

export function RulesAppealView({ lang }: RulesAppealViewProps) {
  const t = COPY[lang];
  const [copiedCli, setCopiedCli] = useState(false);

  const copyCli = () => {
    void navigator.clipboard?.writeText(CLI_SNIPPET);
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Open-Source Maintainer PR Appeal Protocol */}
      <section className="rounded-2xl border-2 border-teal-500/40 bg-gradient-to-br from-teal-50/90 via-white to-slate-50 p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t.appealTitle}</h2>
              <p className="text-sm text-slate-700 mt-1">{t.appealIntro}</p>
            </div>
          </div>

          <a
            href="https://github.com/3566264817a-cyber/mcp-token-xray/issues"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-teal-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition"
          >
            <span>GitHub PR / Issue</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid md:grid-cols-3 gap-4 mt-5">
          {t.appealSteps.map((step) => (
            <div
              key={step.title}
              className="rounded-xl bg-white border border-slate-200/90 p-4 shadow-2xs"
            >
              <h3 className="font-bold text-sm text-slate-900">{step.title}</h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 8 Security Rules Spec */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-teal-600" />
            {t.rulesTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{t.rulesSub}</p>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {SECURITY_RULES_CATALOG.map((rule) => (
            <div
              key={rule.ruleId}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-teal-300">
                    {rule.ruleId}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      rule.defaultSeverity === 'critical'
                        ? 'bg-rose-600 text-white'
                        : rule.defaultSeverity === 'high'
                        ? 'bg-orange-500 text-white'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {rule.defaultSeverity}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-slate-900 mt-2">
                  {lang === 'zh' ? rule.titleZh : rule.titleEn}
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  {lang === 'zh' ? rule.summaryZh : rule.summaryEn}
                </p>
                <div className="mt-2.5 bg-slate-950 text-rose-300 font-mono text-[11px] px-3 py-2 rounded-lg overflow-x-auto">
                  {rule.examplePattern}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 text-xs text-teal-800">
                <strong>{lang === 'zh' ? '修复建议：' : 'Fix: '}</strong>
                {lang === 'zh' ? rule.remediationZh : rule.remediationEn}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Local CLI Quick Start */}
      <section className="rounded-2xl border border-slate-200 bg-[#0B1220] text-slate-100 p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Terminal className="w-5 h-5 text-teal-400" />
              {t.cliTitle}
            </h2>
            <p className="text-xs text-slate-400 mt-1">{t.cliDesc}</p>
          </div>
          <button
            type="button"
            onClick={copyCli}
            className="inline-flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-teal-300 px-3 py-1.5 rounded-lg cursor-pointer"
          >
            {copiedCli ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCli ? t.copied : 'Copy CLI'}
          </button>
        </div>

        <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs text-teal-200 overflow-x-auto leading-relaxed">
          {CLI_SNIPPET}
        </pre>
      </section>
    </div>
  );
}
