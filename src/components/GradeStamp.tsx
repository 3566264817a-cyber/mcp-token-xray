import type { HealthGrade } from '../core';

interface GradeStampProps {
  grade: HealthGrade;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const GRADE_STYLES: Record<HealthGrade, string> = {
  A: 'text-emerald-700 bg-emerald-50 border-emerald-500',
  B: 'text-teal-700 bg-teal-50 border-teal-500',
  C: 'text-amber-700 bg-amber-50 border-amber-500',
  D: 'text-orange-700 bg-orange-50 border-orange-500',
  F: 'text-rose-700 bg-rose-50 border-rose-600',
};

export function GradeStamp({ grade, size = 'md', label }: GradeStampProps) {
  const dims =
    size === 'lg'
      ? 'w-20 h-20 text-4xl border-2'
      : size === 'sm'
      ? 'w-8 h-8 text-sm border'
      : 'w-11 h-11 text-xl border-2';

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div
        className={`clinical-stamp rounded-full flex items-center justify-center font-black tracking-tight select-none ${dims} ${GRADE_STYLES[grade]}`}
        title={`Grade ${grade}`}
      >
        {grade}
      </div>
      {label && (
        <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
          {label}
        </span>
      )}
    </div>
  );
}
