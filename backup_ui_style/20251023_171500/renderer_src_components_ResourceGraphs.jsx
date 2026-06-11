import React, { useMemo } from 'react';
import {
	Chart as ChartJS,
	LineElement,
	PointElement,
	CategoryScale,
	LinearScale,
	Tooltip,
	Legend,
	Filler
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);

const baseOptions = {
	responsive: true,
	maintainAspectRatio: false,
	elements: {
		point: {
			radius: 0
		}
	},
	plugins: {
		legend: {
			display: false
		},
		tooltip: {
			mode: 'index',
			intersect: false
		}
	},
	scales: {
		x: {
			ticks: {
				color: '#94a3b8',
				maxRotation: 0
			},
			grid: {
				color: 'rgba(148, 163, 184, 0.1)'
			}
		},
		y: {
			ticks: {
				color: '#94a3b8'
			},
			grid: {
				color: 'rgba(148, 163, 184, 0.08)'
			}
		}
	}
};

const toLabel = (sample) => new Date(sample.timestamp ?? Date.now()).toLocaleTimeString([], { minute: '2-digit', second: '2-digit' });

export default function ResourceGraphs({ stats }) {
	const charts = useMemo(() => {
		if (!stats?.raw?.length) {
			return null;
		}
		const labels = stats.raw.map(toLabel);
		return {
			cpu: {
				labels,
				datasets: [
					{
						label: 'CPU %',
						data: stats.cpu,
						borderColor: '#38bdf8',
						backgroundColor: 'rgba(56, 189, 248, 0.25)',
						tension: 0.35,
						fill: true
					}
				]
			},
			memory: {
				labels,
				datasets: [
					{
						label: 'Memory (MB)',
						data: stats.memory.map((entry) => entry.usage / (1024 * 1024)),
						borderColor: '#f97316',
						backgroundColor: 'rgba(249, 115, 22, 0.25)',
						tension: 0.35,
						fill: true
					}
				]
			},
			network: {
				labels,
				datasets: [
					{
						label: 'RX (KB/s)',
						data: stats.networkRx.map((value) => value / 1024),
						borderColor: '#34d399',
						backgroundColor: 'rgba(52, 211, 153, 0.25)',
						tension: 0.35,
						fill: true
					},
					{
						label: 'TX (KB/s)',
						data: stats.networkTx.map((value) => value / 1024),
						borderColor: '#60a5fa',
						backgroundColor: 'rgba(96, 165, 250, 0.2)',
						tension: 0.35,
						fill: true
					}
				]
			},
			blockIO: {
				labels,
				datasets: [
					{
						label: 'Read (KB/s)',
						data: stats.blockRead.map((value) => value / 1024),
						borderColor: '#a855f7',
						backgroundColor: 'rgba(168, 85, 247, 0.25)',
						tension: 0.35,
						fill: true
					},
					{
						label: 'Write (KB/s)',
						data: stats.blockWrite.map((value) => value / 1024),
						borderColor: '#f472b6',
						backgroundColor: 'rgba(244, 114, 182, 0.25)',
						tension: 0.35,
						fill: true
					}
				]
			}
		};
	}, [stats]);

	if (!charts) {
		return <p className="text-sm text-slate-300">Waiting for statistics…</p>;
	}

	return (
		<div className="grid gap-6 md:grid-cols-2">
			<div className="h-48">
				<h3 className="text-sm font-semibold text-cpu">CPU Utilization</h3>
				<Line options={baseOptions} data={charts.cpu} updateMode="resize" />
			</div>
			<div className="h-48">
				<h3 className="text-sm font-semibold text-memory">Memory Working Set</h3>
				<Line options={baseOptions} data={charts.memory} updateMode="resize" />
			</div>
			<div className="h-48">
				<h3 className="text-sm font-semibold text-network">Network Throughput</h3>
				<Line options={baseOptions} data={charts.network} updateMode="resize" />
			</div>
			<div className="h-48">
				<h3 className="text-sm font-semibold text-purple-300">Block IO</h3>
				<Line options={baseOptions} data={charts.blockIO} updateMode="resize" />
			</div>
		</div>
	);
}