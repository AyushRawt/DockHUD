import React from 'react';

function formatTimestamp(timestamp) {
	return new Date(timestamp ?? Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function Alerts({ alerts }) {
	if (!alerts?.length) {
		return <p className="text-sm text-slate-300">No active alerts. Threshold breaches will appear here.</p>;
	}

	return (
		<div className="space-y-3">
			<h3 className="text-lg font-semibold text-slate-100">Alert History</h3>
			<ul className="space-y-2">
				{alerts
					.slice()
					.reverse()
					.map((alert) => (
						<li
							key={`${alert.id}-${alert.metric}-${alert.timestamp}`}
							className={`rounded border px-3 py-2 text-sm transition ${
								alert.state === 'triggered'
									? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
									: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
							}`}
						>
							<div className="flex items-center justify-between">
								<span className="font-semibold uppercase tracking-wide">{alert.metric}</span>
								<span className="text-xs">{formatTimestamp(alert.timestamp)}</span>
							</div>
							<div className="mt-1 text-xs text-slate-100/80">
								{alert.name ?? alert.id} · Value {alert.metricValue.toFixed(1)} vs threshold {alert.threshold}
							</div>
							<div className="text-xs text-slate-100/60">{alert.state === 'triggered' ? 'Threshold exceeded' : 'Recovered below threshold'}</div>
						</li>
					))}
			</ul>
		</div>
	);
}