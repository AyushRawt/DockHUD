import React, { useEffect, useMemo, useState } from 'react';

const clampNumber = (value, min, max) => Math.min(Math.max(value, min), max);

export default function ControlsPanel({ container, onUpdateLimits, alertConfig, onAlertConfigChange }) {
	const [cpuCores, setCpuCores] = useState(1);
	const [memoryMb, setMemoryMb] = useState(512);
	const [localAlerts, setLocalAlerts] = useState(alertConfig);

	useEffect(() => {
		if (!container) {
			return;
		}
		const parsedCpu = Number(container?.limits?.cpuCores ?? 1);
		const parsedMemory = Number(container?.limits?.memoryMb ?? 512);
		setCpuCores(parsedCpu);
		setMemoryMb(parsedMemory);
	}, [container]);

	useEffect(() => {
		setLocalAlerts(alertConfig);
	}, [alertConfig]);

	const isDisabled = useMemo(() => !container, [container]);

	const handleSubmit = (event) => {
		event.preventDefault();
		if (!container) {
			return;
		}
		const validCpu = clampNumber(Number(cpuCores), 0.1, 32);
		const validMemory = clampNumber(Number(memoryMb), 32, 262144); // up to 256 GB
		onUpdateLimits?.({ id: container.id, cpuCores: validCpu, memoryMb: validMemory });
	};

	const handleAlertChange = (key, value) => {
		const next = { ...localAlerts, [key]: Number(value) };
		setLocalAlerts(next);
		onAlertConfigChange?.(next);
	};

	return (
		<div className="space-y-4">
			<div>
				<h3 className="text-lg font-semibold text-slate-100">Resource Controls</h3>
				<p className="text-sm text-slate-400">
					Update container cgroup limits. Values are validated before being sent to the main process where Dockerode applies NanoCPU and memory constraints.
				</p>
			</div>

			<form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-3">
				<label className="flex flex-col gap-2">
					<span className="text-xs uppercase tracking-wide text-slate-400">CPU Cores</span>
					<input
						type="number"
						step="0.1"
						min="0.1"
						max="32"
						value={cpuCores}
						onChange={(event) => setCpuCores(event.target.value)}
						className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
						disabled={isDisabled}
					/>
				</label>

				<label className="flex flex-col gap-2">
					<span className="text-xs uppercase tracking-wide text-slate-400">Memory (MB)</span>
					<input
						type="number"
						min="32"
						max="262144"
						step="32"
						value={memoryMb}
						onChange={(event) => setMemoryMb(event.target.value)}
						className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
						disabled={isDisabled}
					/>
				</label>

				<div className="flex items-end">
					<button
						type="submit"
						disabled={isDisabled}
						className="w-full rounded border border-sky-500/50 bg-sky-500/20 px-3 py-2 text-sm font-semibold text-sky-200 transition hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-50"
					>
						Apply Limits
					</button>
				</div>
			</form>

			<div className="rounded border border-slate-800 bg-slate-900/70 p-4">
				<h4 className="text-sm font-semibold text-slate-100">Alert Thresholds</h4>
				<p className="text-xs text-slate-400">
					Alerts fire after sustained threshold breaches. Hysteresis is applied in the main process to avoid flapping.
				</p>
				<div className="mt-4 grid gap-4 md:grid-cols-4">
					<label className="flex flex-col gap-2">
						<span className="text-xs uppercase tracking-wide text-slate-400">CPU %</span>
						<input
							type="number"
							min="10"
							max="100"
							value={localAlerts.cpu}
							onChange={(event) => handleAlertChange('cpu', event.target.value)}
							className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
						/>
					</label>
					<label className="flex flex-col gap-2">
						<span className="text-xs uppercase tracking-wide text-slate-400">Memory %</span>
						<input
							type="number"
							min="10"
							max="100"
							value={localAlerts.memory}
							onChange={(event) => handleAlertChange('memory', event.target.value)}
							className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
						/>
					</label>
					<label className="flex flex-col gap-2">
						<span className="text-xs uppercase tracking-wide text-slate-400">Duration (sec)</span>
						<input
							type="number"
							min="2"
							max="60"
							value={localAlerts.durationSec}
							onChange={(event) => handleAlertChange('durationSec', event.target.value)}
							className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
						/>
					</label>
					<label className="flex flex-col gap-2">
						<span className="text-xs uppercase tracking-wide text-slate-400">Samples Required</span>
						<input
							type="number"
							min="1"
							max="10"
							value={localAlerts.samplesRequired}
							onChange={(event) => handleAlertChange('samplesRequired', event.target.value)}
							className="rounded border border-slate-700 bg-slate-900 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
						/>
					</label>
				</div>
			</div>
		</div>
	);
}