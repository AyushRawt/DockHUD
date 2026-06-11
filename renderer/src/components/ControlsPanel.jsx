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
    <div className="space-y-6">
      <div className="card glass">
        <h3 className="card-title text-ink-strong">Resource Controls</h3>
        <p className="card-subtitle">
          Update container cgroup limits. Values are validated before being sent to the main process where Dockerode applies NanoCPU and memory constraints.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 grid gap-4 md:grid-cols-3">
          <label className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-wide text-ink-muted">CPU Cores</span>
            <input
              type="number"
              step="0.1"
              min="0.1"
              max="32"
              value={cpuCores}
              onChange={(event) => setCpuCores(event.target.value)}
              className="rounded-md border border-[var(--border)] bg-white/80 px-3 py-2 text-sm text-ink-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[rgba(99,102,241,0.24)]"
              disabled={isDisabled}
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-wide text-ink-muted">Memory (MB)</span>
            <input
              type="number"
              min="32"
              max="262144"
              step="32"
              value={memoryMb}
              onChange={(event) => setMemoryMb(event.target.value)}
              className="rounded-md border border-[var(--border)] bg-white/80 px-3 py-2 text-sm text-ink-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[rgba(99,102,241,0.24)]"
              disabled={isDisabled}
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={isDisabled}
              className="btn btn-primary w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              Apply Limits
            </button>
          </div>
        </form>
      </div>

      <div className="card glass">
        <h4 className="text-base font-semibold text-ink-strong">Alert Thresholds</h4>
        <p className="text-xs text-ink-muted">
          Alerts fire after sustained threshold breaches. Hysteresis is applied in the main process to avoid flapping.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-4">
          {[
            { key: 'cpu', label: 'CPU %', min: 10, max: 100 },
            { key: 'memory', label: 'Memory %', min: 10, max: 100 },
            { key: 'durationSec', label: 'Duration (sec)', min: 2, max: 60 },
            { key: 'samplesRequired', label: 'Samples Required', min: 1, max: 10 }
          ].map((field) => (
            <label key={field.key} className="flex flex-col gap-2">
              <span className="text-xs uppercase tracking-wide text-ink-muted">{field.label}</span>
              <input
                type="number"
                min={field.min}
                max={field.max}
                value={localAlerts[field.key]}
                onChange={(event) => handleAlertChange(field.key, event.target.value)}
                className="rounded-md border border-[var(--border)] bg-white/80 px-3 py-2 text-sm text-ink-strong focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[rgba(99,102,241,0.24)]"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
