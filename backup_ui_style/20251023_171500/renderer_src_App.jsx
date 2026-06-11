import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ContainerList from './components/ContainerList.jsx';
import ContainerDetails from './components/ContainerDetails.jsx';
import ControlsPanel from './components/ControlsPanel.jsx';
import Alerts from './components/Alerts.jsx';
import { listContainers, subscribeAlerts, subscribeStats, updateLimits } from './services/api.js';
import { Toaster, toast } from 'sonner';

const HISTORY_LENGTH = 120; // hold roughly two minutes of one-second samples

const getInitialStore = () => ({
	cpu: [],
	memory: [],
	networkRx: [],
	networkTx: [],
	blockRead: [],
	blockWrite: [],
	raw: []
});

const clampHistory = (arr) => (arr.length > HISTORY_LENGTH ? arr.slice(arr.length - HISTORY_LENGTH) : arr);

export default function App() {
	const [containers, setContainers] = useState([]);
	const [statsStore, setStatsStore] = useState(new Map());
	const [selectedId, setSelectedId] = useState(null);
	const [alerts, setAlerts] = useState([]);
	const [alertConfig, setAlertConfig] = useState({
		cpu: 80,
		memory: 75,
		durationSec: 10,
		samplesRequired: 3
	});
	const [error, setError] = useState(null);
	const [isLoading, setIsLoading] = useState(true);

	const refreshContainers = useCallback(async () => {
		try {
			setIsLoading(true);
			const data = await listContainers();
			setContainers(data);
			if (!selectedId && data.length) {
				setSelectedId(data[0].id);
			}
			setError(null);
		} catch (err) {
			console.error('Failed to list containers', err);
			setError(
				err?.message ||
					'Unable to communicate with Docker. Ensure Docker Desktop is running and that the engine API is enabled.'
			);
		} finally {
			setIsLoading(false);
		}
	}, [selectedId]);

	useEffect(() => {
		refreshContainers();
	}, [refreshContainers]);

	useEffect(() => {
		if (!containers.length) {
			return () => undefined;
		}
		const unsubscribeAll = containers.map((container) =>
			subscribeStats(container.id, (payload) => {
				setStatsStore((prev) => {
					const next = new Map(prev);
					const existing = next.get(container.id) ?? getInitialStore();
					const updated = {
						cpu: clampHistory([...existing.cpu, payload.metrics.cpuPercent ?? 0]),
						memory: clampHistory([
							...existing.memory,
							{
								usage: payload.metrics.memoryUsageBytes ?? 0,
								limit: payload.metrics.memoryLimitBytes ?? 1
							}
						]),
						networkRx: clampHistory([...existing.networkRx, payload.metrics.network.rxBytesPerSecond ?? 0]),
						networkTx: clampHistory([...existing.networkTx, payload.metrics.network.txBytesPerSecond ?? 0]),
						blockRead: clampHistory([...existing.blockRead, payload.metrics.blockIO.readBytesPerSecond ?? 0]),
						blockWrite: clampHistory([...existing.blockWrite, payload.metrics.blockIO.writeBytesPerSecond ?? 0]),
						raw: clampHistory([...existing.raw, payload])
					};
					next.set(container.id, updated);
					return next;
				});
			})
		);

		return () => {
			unsubscribeAll.forEach((fn) => {
				try {
					fn?.();
				} catch (err) {
					console.warn('Failed to unsubscribe stats', err);
				}
			});
		};
	}, [containers]);

	useEffect(() => {
		const unsubscribeAlerts = subscribeAlerts((alert) => {
			setAlerts((prev) => {
				const next = [...prev];
				const index = next.findIndex((item) => item.id === alert.id && item.metric === alert.metric);
				if (index >= 0) {
					next[index] = alert;
				} else {
					next.push(alert);
				}
				return next;
			});

			const title = `${alert.metric.toUpperCase()} ${alert.state === 'triggered' ? 'Alert' : 'Recovered'}`;
			const body = `${alert.name ?? alert.id}: ${alert.metricValue.toFixed(1)} (threshold ${alert.threshold})`;
			toast[alert.state === 'triggered' ? 'warning' : 'success'](title, { description: body });
		}, alertConfig);

		return () => {
			unsubscribeAlerts?.();
		};
	}, [alertConfig]);

	const handleSelectContainer = useCallback((containerId) => {
		setSelectedId(containerId);
	}, []);

	const handleUpdateLimits = useCallback(
		async ({ id, cpuCores, memoryMb }) => {
			try {
				await updateLimits(id, { cpuCores, memoryMb });
				toast.success('Resource limits updated', {
					description: `CPU ${cpuCores} cores, Memory ${memoryMb} MB`
				});
			} catch (err) {
				console.error('Failed to update limits', err);
				toast.error('Failed to update limits', {
					description: err?.message ?? 'Unknown error'
				});
			}
		},
		[]
	);

	const selectedContainer = useMemo(
		() => containers.find((item) => item.id === selectedId) ?? null,
		[containers, selectedId]
	);

	const selectedStats = selectedContainer ? statsStore.get(selectedContainer.id) : undefined;

	return (
		<div className="min-h-screen bg-slate-950 text-slate-100">
			<Toaster position="bottom-right" richColors />
			<header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur">
				<div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
					<div>
						<h1 className="text-2xl font-semibold tracking-tight">Docker Resource Monitor</h1>
						<p className="text-sm text-slate-400">
							Monitor container CPU, memory, network, and disk usage in real-time.
						</p>
					</div>
					<button
						type="button"
						onClick={refreshContainers}
						className="rounded border border-slate-700 bg-slate-800 px-3 py-1 text-sm hover:bg-slate-700"
					>
						Refresh
					</button>
				</div>
			</header>

			<main className="mx-auto grid max-w-7xl grid-cols-12 gap-6 px-6 py-6">
				<section className="col-span-12 lg:col-span-4">
					<div className="rounded-lg border border-slate-800 bg-slate-900/70 shadow-xl shadow-slate-950/40">
						<ContainerList
							containers={containers}
							statsStore={statsStore}
							selectedId={selectedId}
							onSelect={handleSelectContainer}
							isLoading={isLoading}
							error={error}
						/>
					</div>
				</section>

				<section className="col-span-12 space-y-6 lg:col-span-8">
					<div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-slate-950/40">
						<ContainerDetails container={selectedContainer} stats={selectedStats} />
					</div>

					<div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-slate-950/40">
						<ControlsPanel
							container={selectedContainer}
							onUpdateLimits={handleUpdateLimits}
							alertConfig={alertConfig}
							onAlertConfigChange={setAlertConfig}
						/>
					</div>

					<div className="rounded-lg border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-slate-950/40">
						<Alerts alerts={alerts} />
					</div>
				</section>
			</main>
		</div>
	);
}