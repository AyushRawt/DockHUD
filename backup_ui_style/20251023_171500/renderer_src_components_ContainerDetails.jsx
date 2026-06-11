import React, { useMemo } from 'react';
import ResourceGraphs from './ResourceGraphs.jsx';
import { containerActions } from '../services/api.js';
import { toast } from 'sonner';

function formatBytes(bytes = 0) {
	if (bytes === 0) return '0 B';
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
	const value = bytes / Math.pow(1024, exponent);
	return `${value.toFixed(1)} ${units[exponent]}`;
}

export default function ContainerDetails({ container, stats }) {
	const latest = stats?.raw?.[stats.raw.length - 1];
	const summary = useMemo(() => {
		if (!latest) {
			return {
				cpu: 0,
				memory: { usage: 0, limit: 1 },
				network: { rx: 0, tx: 0 },
				block: { read: 0, write: 0 }
			};
		}
		return {
			cpu: latest.metrics.cpuPercent ?? 0,
			memory: {
				usage: latest.metrics.memoryUsageBytes ?? 0,
				limit: latest.metrics.memoryLimitBytes ?? 1
			},
			network: {
				rx: latest.metrics.network.rxBytesPerSecond ?? 0,
				tx: latest.metrics.network.txBytesPerSecond ?? 0
			},
			block: {
				read: latest.metrics.blockIO.readBytesPerSecond ?? 0,
				write: latest.metrics.blockIO.writeBytesPerSecond ?? 0
			}
		};
	}, [latest]);

	if (!container) {
		return <p className="text-sm text-slate-300">Select a container to inspect its detailed statistics.</p>;
	}

	const handleAction = async (action) => {
		try {
			await containerActions[action](container.id);
			toast.success(`${action.toUpperCase()} command sent`, {
				description: `${container.name} (${container.id.slice(0, 12)})`
			});
		} catch (err) {
			console.error(`Failed to ${action} container`, err);
			toast.error(`Failed to ${action} container`, { description: err?.message ?? 'Unknown error' });
		}
	};

	return (
		<div className="space-y-4">
			<div>
				<div className="flex items-center justify-between">
					<div>
						<h2 className="text-xl font-semibold text-slate-100">{container.name}</h2>
						<p className="text-sm text-slate-400">{container.id}</p>
					</div>
					<div className="flex gap-2">
						<button
							type="button"
							onClick={() => handleAction('start')}
							className="rounded border border-emerald-500/50 bg-emerald-500/20 px-3 py-1 text-sm font-medium text-emerald-300 hover:bg-emerald-500/30"
						>
							Start
						</button>
						<button
							type="button"
							onClick={() => handleAction('stop')}
							className="rounded border border-rose-500/50 bg-rose-500/20 px-3 py-1 text-sm font-medium text-rose-300 hover:bg-rose-500/30"
						>
							Stop
						</button>
						<button
							type="button"
							onClick={() => handleAction('restart')}
							className="rounded border border-sky-500/50 bg-sky-500/20 px-3 py-1 text-sm font-medium text-sky-300 hover:bg-sky-500/30"
						>
							Restart
						</button>
					</div>
				</div>
				<div className="mt-2 grid grid-cols-2 gap-4 text-sm text-slate-300 md:grid-cols-4">
					<div>
						<div className="text-xs uppercase tracking-wide text-slate-400">CPU</div>
						<div className="text-lg font-semibold text-cpu">{summary.cpu.toFixed(1)}%</div>
					</div>
					<div>
						<div className="text-xs uppercase tracking-wide text-slate-400">Memory</div>
						<div className="text-lg font-semibold text-memory">
							{formatBytes(summary.memory.usage)} / {formatBytes(summary.memory.limit)}
						</div>
					</div>
					<div>
						<div className="text-xs uppercase tracking-wide text-slate-400">Network</div>
						<div className="text-lg font-semibold text-network">
							↓ {formatBytes(summary.network.rx)}/s · ↑ {formatBytes(summary.network.tx)}/s
						</div>
					</div>
					<div>
						<div className="text-xs uppercase tracking-wide text-slate-400">Block IO</div>
						<div className="text-lg font-semibold text-purple-300">
							R {formatBytes(summary.block.read)}/s · W {formatBytes(summary.block.write)}/s
						</div>
					</div>
				</div>
			</div>

			<ResourceGraphs stats={stats} />
		</div>
	);
}