import React from 'react';

function formatTimestamp(timestamp) {
  return new Date(timestamp ?? Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function Alerts({ alerts }) {
  if (!alerts?.length) {
    return <p className="text-sm text-ink-muted">No active alerts. Threshold breaches will appear here.</p>;
  }

  return (
    <div className="card glass space-y-4">
      <h3 className="card-title text-ink-strong">Alert History</h3>
      <ul className="space-y-3">
        {alerts
          .slice()
          .reverse()
          .map((alert) => (
            <li
              key={`${alert.id}-${alert.metric}-${alert.timestamp}`}
              className={`rounded-lg border px-4 py-3 text-sm shadow-sm transition ${
                alert.state === 'triggered'
                  ? 'border-[rgba(239,68,68,0.25)] bg-[rgba(254,226,226,0.85)] text-[var(--danger)]'
                  : 'border-[rgba(16,185,129,0.25)] bg-[rgba(236,253,245,0.9)] text-[var(--success)]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.18em] text-ink-strong">{alert.metric}</span>
                <span className="text-xs text-ink-muted">{formatTimestamp(alert.timestamp)}</span>
              </div>
              <div className="mt-1 text-xs text-ink-subtle">
                {alert.name ?? alert.id} · Value {alert.metricValue.toFixed(1)} vs threshold {alert.threshold}
              </div>
              <div className="text-xs text-ink-muted">{alert.state === 'triggered' ? 'Threshold exceeded' : 'Recovered below threshold'}</div>
            </li>
          ))}
      </ul>
    </div>
  );
}
