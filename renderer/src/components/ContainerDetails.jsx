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
    return <p className="text-sm text-ink-muted">Select a container to inspect its detailed statistics.</p>;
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
    <div className="space-y-6">
      <div className="card glass">
        <div className="card-header">
          <div>
            <h2 className="card-title text-ink-strong">{container.name}</h2>
            <p className="break-all text-xs uppercase tracking-[0.18em] text-ink-muted">{container.id}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleAction('start')}
              className="btn btn-ghost text-[var(--success)] hover:text-white"
            >
              Start
            </button>
            <button
              type="button"
              onClick={() => handleAction('stop')}
              className="btn btn-danger"
            >
              Stop
            </button>
            <button
              type="button"
              onClick={() => handleAction('restart')}
              className="btn btn-primary"
            >
              Restart
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-4 text-sm text-ink-muted md:grid-cols-4">
          <div>
            <div className="text-xs uppercase tracking-wide text-ink-muted">CPU</div>
            <div className="text-2xl font-semibold text-[var(--accent)]">{summary.cpu.toFixed(1)}%</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-ink-muted">Memory</div>
            <div className="text-2xl font-semibold text-[var(--accent-2)]">
              {formatBytes(summary.memory.usage)} / {formatBytes(summary.memory.limit)}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-ink-muted">Network</div>
            <div className="text-2xl font-semibold text-[var(--accent-3)]">
              ↓ {formatBytes(summary.network.rx)}/s · ↑ {formatBytes(summary.network.tx)}/s
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-ink-muted">Block IO</div>
            <div className="text-2xl font-semibold text-[#8b5cf6]">
              R {formatBytes(summary.block.read)}/s · W {formatBytes(summary.block.write)}/s
            </div>
          </div>
        </div>
      </div>

      <div className="card glass">
        <ResourceGraphs stats={stats} />
      </div>
    </div>
  );
}
