import React from 'react';
import ContainerRow from './ContainerRow.jsx';

export default function ContainerList({
  containers,
  statsStore,
  selectedId,
  onSelect,
  isLoading,
  error
}) {
  if (error) {
    return (
      <div className="space-y-3 rounded-xl border border-[var(--danger)]/30 bg-[rgba(254,226,226,0.8)] p-4 text-ink-subtle shadow-sm">
        <h2 className="text-lg font-semibold text-ink-strong">Docker engine unavailable</h2>
        <p className="text-sm text-ink-muted">
          {error}
          <br />
          On Windows ensure Docker Desktop is running and that the setting “Expose daemon on tcp://localhost:2375 without TLS” is enabled. On Linux ensure your user has
          access to /var/run/docker.sock.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-20 animate-pulse rounded-xl bg-[rgba(99,102,241,0.08)]" />
        <div className="h-20 animate-pulse rounded-xl bg-[rgba(14,165,233,0.08)]" />
        <div className="h-20 animate-pulse rounded-xl bg-[rgba(236,72,153,0.08)]" />
      </div>
    );
  }

  if (!containers.length) {
    return (
      <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[rgba(255,255,255,0.9)] p-5 text-sm text-ink-muted shadow-sm">
        <h2 className="text-lg font-semibold text-ink-strong">No containers detected</h2>
        <p>
          Start a Docker container or switch to mock mode with{' '}
          <code className="rounded bg-[rgba(99,102,241,0.12)] px-2 py-0.5 text-[var(--accent)]">DRM_MOCK=true</code> to explore the UI without Docker.
        </p>
      </div>
    );
  }

  return (
    <div className="card glass fade-in-up">
      <div className="card-header border-b border-[var(--border)]/70 pb-3">
        <h2 className="card-title">Containers</h2>
        <span className="text-xs font-medium uppercase tracking-[0.18em] text-ink-muted">{containers.length}</span>
      </div>
      <ul className="divide-y divide-[rgba(15,23,42,0.06)]">
        {containers.map((container) => (
          <li key={container.id}>
            <ContainerRow
              container={container}
              stats={statsStore.get(container.id)}
              isSelected={selectedId === container.id}
              onSelect={onSelect}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
