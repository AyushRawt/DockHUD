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
		<svg viewBox="0 0 120 16" xmlns="http://www.w3.org/2000/svg" className="h-4 w-28 text-cpu">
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
	const statusColor = container.state === 'running' ? 'text-emerald-400' : 'text-slate-400';

	return (
		<button
			type="button"
			onClick={() => onSelect?.(container.id)}
			className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-800/60 ${
				isSelected ? 'bg-slate-800/60' : ''
			}`}
		>
			<div>
				<div className="flex items-center gap-2">
					<span className={`text-xs uppercase tracking-wide ${statusColor}`}>{container.state}</span>
					<span className="text-sm font-semibold text-slate-100">{container.name}</span>
				</div>
				<div className="text-xs text-slate-400">{container.image}</div>
			</div>
			<div className="flex items-center gap-5">
				<div className="text-right">
					<div className="text-sm font-semibold text-cpu">{latestCpu.toFixed(1)}%</div>
					<div className="text-xs text-slate-400">CPU</div>
				</div>
				<div className="text-right">
					<div className="text-sm font-semibold text-memory">{(latestMem.usage / (1024 * 1024)).toFixed(0)} MB</div>
					<div className="text-xs text-slate-400">{memPercent.toFixed(0)}%</div>
				</div>
				<Sparkline data={stats?.cpu ?? []} color="#38bdf8" />
			</div>
		</button>
	);
}