import { useMemo, useState } from 'react';
import { ArrowUpRight, Search, ShieldAlert, ShieldCheck, Trophy } from 'lucide-react';
import { getLeaderboardEntries, type LeaderboardEntry } from '../data/leaderboard';
import { COPY, type Lang } from '../i18n/copy';
import { GradeStamp } from './GradeStamp';

interface LeaderboardViewProps {
  lang: Lang;
  onSelectEntry: (entry: LeaderboardEntry) => void;
}

export function LeaderboardView({ lang, onSelectEntry }: LeaderboardViewProps) {
  const t = COPY[lang];
  const entries = useMemo(() => getLeaderboardEntries(), []);
  const [query, setQuery] = useState('');
  const [originFilter, setOriginFilter] = useState<'all' | 'community' | 'redteam'>('all');
  const [sortBy, setSortBy] = useState<'tokens_desc' | 'tokens_asc' | 'security_asc' | 'savings_desc'>('tokens_desc');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (originFilter === 'community' && e.origin !== 'community_snapshot') return false;
        if (originFilter === 'redteam' && e.origin === 'community_snapshot') return false;
        if (!q) return true;
        return (
          e.name.toLowerCase().includes(q) ||
          e.nameZh.toLowerCase().includes(q) ||
          e.vendor.toLowerCase().includes(q) ||
          e.taglineZh.toLowerCase().includes(q) ||
          e.taglineEn.toLowerCase().includes(q)
        );
      })
      .slice()
      .sort((a, b) => {
        if (sortBy === 'tokens_desc') return b.report.totalTokens - a.report.totalTokens;
        if (sortBy === 'tokens_asc') return a.report.totalTokens - b.report.totalTokens;
        if (sortBy === 'security_asc') return a.report.securityScore - b.report.securityScore;
        return b.slimPreview.savingsPercent - a.slimPreview.savingsPercent;
      });
  }, [entries, query, originFilter, sortBy]);

  const gradeACount = entries.filter((e) => e.report.overallGrade === 'A').length;
  const gradeFCount = entries.filter((e) => e.report.overallGrade === 'F').length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              {t.leaderboardTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
              {t.leaderboardSub}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono">
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg">
              A-Grade: <strong>{gradeACount}</strong>
            </div>
            <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3 py-1.5 rounded-lg">
              F-Grade / Alert: <strong>{gradeFCount}</strong>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:border-teal-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(
              [
                ['all', t.originAll],
                ['community', t.originCommunity],
                ['redteam', t.originRedteam],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOriginFilter(key)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  originFilter === key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium"
            >
              <option value="tokens_desc">
                {lang === 'zh' ? '排序：Token 税从高到低（最臃肿优先）' : 'Sort: Token Tax (High → Low)'}
              </option>
              <option value="tokens_asc">
                {lang === 'zh' ? '排序：Token 税从低到高（最轻盈优等）' : 'Sort: Token Tax (Low → High)'}
              </option>
              <option value="security_asc">
                {lang === 'zh' ? '排序：安全分从低到高（高危优先）' : 'Sort: Security Score (Risky First)'}
              </option>
              <option value="savings_desc">
                {lang === 'zh' ? '排序：瘦身省流潜力最大' : 'Sort: Biggest Slim Savings'}
              </option>
            </select>
          </div>
        </div>
      </section>

      {/* Leaderboard Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">#</th>
                <th className="py-3 px-4">{lang === 'zh' ? 'MCP 插件与体检摘要' : 'MCP Server & Diagnosis'}</th>
                <th className="py-3 px-4 text-right">{lang === 'zh' ? '每轮 Token 税' : 'Token Tax / Turn'}</th>
                <th className="py-3 px-4 text-center">{lang === 'zh' ? '安全分' : 'Security'}</th>
                <th className="py-3 px-4 text-center">{lang === 'zh' ? '综合评级' : 'Grade'}</th>
                <th className="py-3 px-4 text-right">{lang === 'zh' ? '一键瘦身' : 'Slimming'}</th>
                <th className="py-3 px-4 text-right">{lang === 'zh' ? '操作' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((entry, idx) => {
                const highCount =
                  entry.report.severityCounts.critical + entry.report.severityCounts.high;
                return (
                  <tr
                    key={entry.id}
                    className={`hover:bg-teal-50/40 transition ${
                      entry.origin === 'redteam_demo' ? 'bg-rose-50/30' : ''
                    }`}
                  >
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-400">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-3.5 px-4 max-w-md">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900">
                          {lang === 'zh' ? entry.nameZh : entry.name}
                        </span>
                        {entry.origin === 'redteam_demo' ? (
                          <span className="text-[10px] font-bold bg-rose-600 text-white px-1.5 py-0.5 rounded">
                            {lang === 'zh' ? '红队投毒靶标' : 'Red-Team Demo'}
                          </span>
                        ) : entry.origin === 'benchmark_bloat' ? (
                          <span className="text-[10px] font-bold bg-orange-600 text-white px-1.5 py-0.5 rounded">
                            {lang === 'zh' ? '臃肿压测靶标' : 'Bloat Fixture'}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                            {entry.snapshotVersion}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {lang === 'zh' ? entry.taglineZh : entry.taglineEn}
                      </p>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {entry.vendor} · {entry.report.toolCount} tools
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      <div className="font-bold text-slate-900">
                        {entry.report.totalTokens.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {entry.report.costs.pct128k}% of 128K
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1 font-mono text-xs font-bold">
                        {highCount > 0 ? (
                          <span className="inline-flex items-center gap-1 text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {entry.report.securityScore}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {entry.report.securityScore}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <GradeStamp grade={entry.report.overallGrade} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono">
                      {entry.slimPreview.savingsPercent >= 20 ? (
                        <span className="inline-block text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          -{entry.slimPreview.savingsPercent}%
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectEntry(entry)}
                        className="inline-flex items-center gap-1 text-xs font-bold bg-slate-900 hover:bg-teal-600 text-white px-3 py-1.5 rounded-lg transition cursor-pointer"
                      >
                        {t.inspectBtn}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
