import React, { useMemo } from 'react';

const MAX_POINTS = 30;

function Sparkline({ data, color }) {
  const points = useMemo(() => {
    if (!data?.length) {
      return '0,16 120,16';
    }
    const trimmed = data.slice(-MAX_POINTS);
    const max = Math.max(...trimmed, 1);
    const min = Math.min(...trimmed, 0);
    const range = max - min || 1;
    const step = 120 / (trimmed.length - 1 || 1);
    return trimmed
      .map((value, index) => {
        const x = index * step;
        const normalized = (value - min) / range;
        const y = 16 - normalized * 16;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [data]);

  return (
    <svg
      viewBox="0 0 120 16"
      xmlns="http://www.w3.org/2000/svg"
      className="h-4 w-full text-cpu"
      preserveAspectRatio="none"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
      />
    </svg>
  );
}

export default function ContainerRow({ container, stats, isSelected, onSelect }) {
  const latestCpu = stats?.cpu?.[stats.cpu.length - 1] ?? 0;
  const latestMem = stats?.memory?.[stats.memory.length - 1] ?? { usage: 0, limit: 1 };
  const memPercent = latestMem.limit ? (latestMem.usage / latestMem.limit) * 100 : 0;
  const isRunning = container.state === 'running';
  const statusClasses = isRunning
    ? 'badge bg-[rgba(16,185,129,0.16)] text-[var(--success)]'
    : 'badge bg-[rgba(203,213,225,0.4)] text-ink-muted';

  return (
    <button
      type="button"
      onClick={() => onSelect?.(container.id)}
      className={`group flex w-full flex-col gap-4 rounded-2xl border border-transparent px-5 py-4 text-left transition md:flex-row md:items-center md:justify-between ${
        isSelected
          ? 'border-[rgba(99,102,241,0.45)] bg-[rgba(255,255,255,0.95)] shadow-glow'
          : 'hover:bg-[rgba(255,255,255,0.78)] hover:shadow-lg'
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={statusClasses}>{container.state}</span>
          <span className="truncate text-base font-semibold text-ink-strong" title={container.name}>
            {container.name}
          </span>
        </div>
        <div className="truncate text-xs text-ink-muted" title={container.image}>
          {container.image}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 md:justify-end">
        <div className="min-w-[72px] text-left md:text-right">
          <div className="text-sm font-semibold text-[var(--accent)]">{latestCpu.toFixed(1)}%</div>
          <div className="text-xs uppercase tracking-wide text-ink-muted">CPU</div>
        </div>
        <div className="min-w-[72px] text-left md:text-right">
          <div className="text-sm font-semibold text-[var(--accent-2)]">
            {(latestMem.usage / (1024 * 1024)).toFixed(0)} MB
          </div>
          <div className="text-xs uppercase tracking-wide text-ink-muted">{memPercent.toFixed(0)}%</div>
        </div>
        <div className="flex h-10 w-full max-w-[160px] flex-shrink-0 items-center justify-center rounded-full bg-[rgba(99,102,241,0.12)] px-3 md:w-40">
          <Sparkline data={stats?.cpu ?? []} color="var(--accent)" />
        </div>
      </div>
    </button>
  );
}
