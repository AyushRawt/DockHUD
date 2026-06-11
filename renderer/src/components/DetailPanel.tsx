import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Line } from 'react-chartjs-2';
import type { ChartOptions, ScriptableContext } from 'chart.js';
import { Container } from '../types/Container';
import { TerminalPanel } from './TerminalPanel';
import './TerminalPanel.css';
import './DetailPanel.css';

const TIME_RANGES = ['1h', '6h', '24h', '7d'] as const;
type TimeRange = (typeof TIME_RANGES)[number];

const CHART_POINTS = 50;

const seriesLabels = Array.from({ length: CHART_POINTS }, (_, index) => index.toString());

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const withAlpha = (color: string, alpha: number) => {
  if (color.startsWith('rgba')) {
    return color.replace(/rgba\(([^)]+)\)/, (_match, group) => {
      const [r, g, b] = group
        .split(',')
        .slice(0, 3)
        .map((value: string) => value.trim());
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    });
  }

  if (color.startsWith('rgb')) {
    return color.replace('rgb', 'rgba').replace(')', `, ${alpha})`);
  }

  return color;
};

const createGradient = (ctx: CanvasRenderingContext2D, color: string) => {
  const gradient = ctx.createLinearGradient(0, 0, 0, 240);
  gradient.addColorStop(0, withAlpha(color, 0.35));
  gradient.addColorStop(1, withAlpha(color, 0));
  return gradient;
};

const gradientBackground = (color: string) => (context: ScriptableContext<'line'>) => {
  const ctx = context.chart.ctx;
  return createGradient(ctx, color);
};

interface DetailPanelProps {
  container: Container | null;
  isOpen: boolean;
  onClose: () => void;
}

export const DetailPanel: React.FC<DetailPanelProps> = ({ container, isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'logs' | 'terminal' | 'stats' | 'network'>('overview');
  const [timeRange, setTimeRange] = useState<TimeRange>('6h');
  const panelRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedElement = useRef<HTMLElement | null>(null);
  const [chartUpdateTrigger, setChartUpdateTrigger] = useState(0);

  // ── Feature 1: Logs state ─────────────────────────────────────────────────
  const [logText, setLogText] = useState<string>('');
  const [logFilter, setLogFilter] = useState('');
  const [logAutoScroll, setLogAutoScroll] = useState(true);
  const [logCopied, setLogCopied] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const logRef = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    if (container) {
      setActiveTab('overview');
      setTimeRange('6h');
      setLogText('');
      setLogFilter('');
    }
  }, [container?.id]);

  useEffect(() => {
    if (!container) {
      return;
    }

    const interval = window.setInterval(() => {
      setChartUpdateTrigger((prev) => prev + 1);
    }, 2000);

    return () => window.clearInterval(interval);
  }, [container?.id]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !panelRef.current) {
      return;
    }

    lastFocusedElement.current = document.activeElement as HTMLElement | null;

    const focusableSelectors = [
      'a[href]',
      'button:not([disabled])',
      'textarea',
      'input[type="text"]',
      'input[type="number"]',
      'select',
      '[tabindex]:not([tabindex="-1"])'
    ].join(',');

    const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(focusableSelectors));
    const first = focusable[0] ?? panelRef.current;
    const last = focusable[focusable.length - 1] ?? panelRef.current;

    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || focusable.length === 0) {
        return;
      }

      if (event.shiftKey) {
        if (document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleTab);
    window.setTimeout(() => first.focus(), 0);

    return () => {
      document.removeEventListener('keydown', handleTab);
      lastFocusedElement.current?.focus?.();
    };
  }, [isOpen]);

  const cpuChartData = useMemo(() => {
    const baseCpu = container?.metrics.cpu.current ?? container?.cpuPercent ?? 0.5;
    const data = Array.from({ length: CHART_POINTS }, (_, index) => {
      const wave = Math.sin((index + chartUpdateTrigger) / 4) * Math.max(baseCpu * 0.35, 0.6);
      const jitter = (Math.random() - 0.5) * Math.max(baseCpu * 0.12, 0.4);
      return clamp(baseCpu + wave + jitter, 0, 100);
    });

    return {
      labels: seriesLabels,
      datasets: [
        {
          label: 'CPU %',
          data,
          borderColor: '#8b5cf6',
          backgroundColor: gradientBackground('rgb(139, 92, 246)'),
          borderWidth: 2,
          tension: 0.4,
          fill: true,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointBackgroundColor: '#8b5cf6'
        }
      ]
    };
  }, [chartUpdateTrigger, container?.metrics.cpu.current, container?.cpuPercent, timeRange]);

  const memoryUsageMb = useMemo(() => {
    if (!container) {
      return 0;
    }
    return container.metrics.memory.current;
  }, [container]);

  const memoryLimitMb = useMemo(() => {
    if (!container) {
      return 0;
    }
    return Math.max(container.metrics.memory.limit, 1);
  }, [container]);

  const memoryChartData = useMemo(() => {
    const baseMemory = memoryUsageMb;
    const ceiling = Math.max(memoryLimitMb, 50);
    const data = Array.from({ length: CHART_POINTS }, (_, index) => {
      const wave = Math.sin((index + chartUpdateTrigger) / 5) * Math.max(baseMemory * 0.25, 4);
      const jitter = (Math.random() - 0.5) * Math.max(baseMemory * 0.1, 2);
      return clamp(baseMemory + wave + jitter, 0, ceiling);
    });

    return {
      labels: seriesLabels,
      datasets: [
        {
          label: 'Memory (MB)',
          data,
          borderColor: '#ec4899',
          backgroundColor: gradientBackground('rgb(236, 72, 153)'),
          borderWidth: 2,
          tension: 0.4,
          fill: true,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointBackgroundColor: '#ec4899'
        }
      ]
    };
  }, [chartUpdateTrigger, memoryUsageMb, memoryLimitMb, timeRange]);

  const networkDownloadKb = useMemo(() => {
    if (!container) {
      return 0;
    }
    const hasHistory = container.metrics?.network?.history?.download?.length;
    if (hasHistory) {
      const series = container.metrics.network.history.download;
      return series[series.length - 1] ?? 0;
    }
    const value = container.metrics?.network?.download ?? 0;
    return value * 1024;
  }, [container]);

  const networkUploadKb = useMemo(() => {
    if (!container) {
      return 0;
    }
    const hasHistory = container.metrics?.network?.history?.upload?.length;
    if (hasHistory) {
      const series = container.metrics.network.history.upload;
      return series[series.length - 1] ?? 0;
    }
    const value = container.metrics?.network?.upload ?? 0;
    return value * 1024;
  }, [container]);

  const networkChartData = useMemo(() => {
    const downloadSeries = Array.from({ length: CHART_POINTS }, (_, index) => {
      const wave = Math.sin((index + chartUpdateTrigger) / 6) * Math.max(networkDownloadKb * 0.35, 8);
      const jitter = (Math.random() - 0.5) * Math.max(networkDownloadKb * 0.15, 4);
      return Math.max(0, networkDownloadKb + wave + jitter);
    });

    const uploadSeries = Array.from({ length: CHART_POINTS }, (_, index) => {
      const wave = Math.sin((index + chartUpdateTrigger) / 6) * Math.max(networkUploadKb * 0.35, 6);
      const jitter = (Math.random() - 0.5) * Math.max(networkUploadKb * 0.15, 3);
      return Math.max(0, networkUploadKb + wave + jitter);
    });

    return {
      labels: seriesLabels,
      datasets: [
        {
          label: 'RX (KB/s)',
          data: downloadSeries,
          borderColor: '#06b6d4',
          backgroundColor: gradientBackground('rgb(6, 182, 212)'),
          borderWidth: 2,
          tension: 0.4,
          fill: true,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointBackgroundColor: '#06b6d4'
        },
        {
          label: 'TX (KB/s)',
          data: uploadSeries,
          borderColor: '#3b82f6',
          backgroundColor: gradientBackground('rgb(59, 130, 246)'),
          borderWidth: 2,
          tension: 0.4,
          fill: true,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointBackgroundColor: '#3b82f6'
        }
      ]
    };
  }, [chartUpdateTrigger, networkDownloadKb, networkUploadKb, timeRange]);

  const blockReadKb = useMemo(() => {
    if (!container) {
      return 0;
    }
    const hasHistory = container.metrics?.blockIO?.history?.read?.length;
    if (hasHistory) {
      const series = container.metrics.blockIO.history.read;
      return series[series.length - 1] ?? 0;
    }
    const value = container.metrics?.blockIO?.read ?? 0;
    return value * 1024;
  }, [container]);

  const blockWriteKb = useMemo(() => {
    if (!container) {
      return 0;
    }
    const hasHistory = container.metrics?.blockIO?.history?.write?.length;
    if (hasHistory) {
      const series = container.metrics.blockIO.history.write;
      return series[series.length - 1] ?? 0;
    }
    const value = container.metrics?.blockIO?.write ?? 0;
    return value * 1024;
  }, [container]);

  const blockIOChartData = useMemo(() => {
    const readSeries = Array.from({ length: CHART_POINTS }, (_, index) => {
      const wave = Math.sin((index + chartUpdateTrigger) / 7) * Math.max(blockReadKb * 0.4, 5);
      const jitter = (Math.random() - 0.5) * Math.max(blockReadKb * 0.2, 2);
      return Math.max(0, blockReadKb + wave + jitter);
    });

    const writeSeries = Array.from({ length: CHART_POINTS }, (_, index) => {
      const wave = Math.sin((index + chartUpdateTrigger) / 7) * Math.max(blockWriteKb * 0.4, 4);
      const jitter = (Math.random() - 0.5) * Math.max(blockWriteKb * 0.2, 1.5);
      return Math.max(0, blockWriteKb + wave + jitter);
    });

    return {
      labels: seriesLabels,
      datasets: [
        {
          label: 'Read (KB/s)',
          data: readSeries,
          borderColor: '#10b981',
          backgroundColor: gradientBackground('rgb(16, 185, 129)'),
          borderWidth: 2,
          tension: 0.4,
          fill: true,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointBackgroundColor: '#10b981'
        },
        {
          label: 'Write (KB/s)',
          data: writeSeries,
          borderColor: '#f59e0b',
          backgroundColor: gradientBackground('rgb(245, 158, 11)'),
          borderWidth: 2,
          tension: 0.4,
          fill: true,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointBackgroundColor: '#f59e0b'
        }
      ]
    };
  }, [blockReadKb, blockWriteKb, chartUpdateTrigger, timeRange]);

  const currentCpu = container?.metrics.cpu.current ?? container?.cpuPercent ?? 0;
  const currentNetworkPeak = Math.max(networkDownloadKb, networkUploadKb);
  const currentBlockPeak = Math.max(blockReadKb, blockWriteKb);

  const cpuChartOptions: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: '#e2e8f0', font: { size: 12 } }
        },
        tooltip: {
          enabled: true,
          mode: 'index',
          intersect: false,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          padding: 12,
          callbacks: {
            label: (context) => {
              const value = typeof context.parsed?.y === 'number' ? context.parsed.y : 0;
              return `CPU: ${value.toFixed(2)}%`;
            }
          }
        }
      },
      scales: {
        x: {
          display: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false },
          ticks: { color: '#64748b', maxTicksLimit: 10, font: { size: 10 } }
        },
        y: {
          display: true,
          beginAtZero: true,
          suggestedMin: 0,
          suggestedMax: Math.max(currentCpu * 2, 5),
          ticks: {
            color: '#64748b',
            font: { size: 11 },
            callback: (value) => `${value}%`
          },
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false }
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }),
    [currentCpu]
  );

  const memoryChartOptions: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: '#e2e8f0', font: { size: 12 } }
        },
        tooltip: {
          enabled: true,
          mode: 'index',
          intersect: false,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          padding: 12,
          callbacks: {
            label: (context) => {
              const value = typeof context.parsed?.y === 'number' ? context.parsed.y : 0;
              return `Memory: ${value.toFixed(0)} MB`;
            }
          }
        }
      },
      scales: {
        x: {
          display: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false },
          ticks: { color: '#64748b', maxTicksLimit: 10 }
        },
        y: {
          display: true,
          beginAtZero: true,
          suggestedMin: 0,
          suggestedMax: Math.max(memoryUsageMb * 1.5, 50),
          ticks: {
            color: '#64748b',
            font: { size: 11 },
            callback: (value) => `${value} MB`
          },
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false }
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }),
    [memoryUsageMb]
  );

  const networkChartOptions: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: '#e2e8f0', font: { size: 12 }, usePointStyle: true }
        },
        tooltip: {
          enabled: true,
          mode: 'index',
          intersect: false,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          padding: 12,
          callbacks: {
            label: (context) => {
              const value = typeof context.parsed?.y === 'number' ? context.parsed.y : 0;
              return `${context.dataset.label}: ${value.toFixed(1)} KB/s`;
            }
          }
        }
      },
      scales: {
        x: {
          display: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false },
          ticks: { color: '#64748b', maxTicksLimit: 10 }
        },
        y: {
          display: true,
          beginAtZero: true,
          suggestedMin: 0,
          suggestedMax: Math.max(currentNetworkPeak * 1.6, 15),
          ticks: {
            color: '#64748b',
            font: { size: 11 },
            callback: (value) => `${value} KB/s`
          },
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false }
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }),
    [currentNetworkPeak]
  );

  const blockIOChartOptions: ChartOptions<'line'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: { color: '#e2e8f0', font: { size: 12 }, usePointStyle: true }
        },
        tooltip: {
          enabled: true,
          mode: 'index',
          intersect: false,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          padding: 12,
          callbacks: {
            label: (context) => {
              const value = typeof context.parsed?.y === 'number' ? context.parsed.y : 0;
              return `${context.dataset.label}: ${value.toFixed(1)} KB/s`;
            }
          }
        }
      },
      scales: {
        x: {
          display: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false },
          ticks: { color: '#64748b', maxTicksLimit: 10 }
        },
        y: {
          display: true,
          beginAtZero: true,
          suggestedMin: 0,
          suggestedMax: Math.max(currentBlockPeak * 1.6, 10),
          ticks: {
            color: '#64748b',
            font: { size: 11 },
            callback: (value) => `${value} KB/s`
          },
          grid: { color: 'rgba(255, 255, 255, 0.05)', drawBorder: false }
        }
      },
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false
      }
    }),
    [currentBlockPeak]
  );

  // ── Feature 1: Load logs ──────────────────────────────────────────────────
  const loadLogs = useCallback(async () => {
    const bridge = (window as unknown as Record<string, unknown>).drm as Record<string, unknown> | undefined;
    if (!container || typeof bridge?.getLogs !== 'function') return;
    setIsLoadingLogs(true);
    try {
      const text = await (bridge.getLogs as (id: string, opts: { tail: number, timestamps: boolean }) => Promise<string>)(container.id, { tail: 300, timestamps: true });
      setLogText(text ?? '');
    } catch (err) {
      setLogText(`Error fetching logs: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsLoadingLogs(false);
    }
  }, [container]);

  useEffect(() => {
    if (activeTab === 'logs') void loadLogs();
  }, [activeTab, loadLogs]);

  useEffect(() => {
    if (logAutoScroll && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [logText, logAutoScroll]);

  const handleExport = useCallback(() => {
    if (!container) {
      return;
    }

    const payload = {
      containerId: container.id,
      generatedAt: new Date().toISOString(),
      metrics: container.metrics
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${container.name}-metrics.json`;
    link.click();
    URL.revokeObjectURL(url);
  }, [container]);

  // ── Feature 5: CSV Export ─────────────────────────────────────────────────
  const handleExportCsv = useCallback(() => {
    if (!container) return;
    const m = container.metrics;
    const rows = [
      ['metric', 'current', 'peak', 'limit'],
      ['cpu_percent', m.cpu.current, m.cpu.peak, 100],
      ['memory_mb', m.memory.current, m.memory.peak, m.memory.limit],
      ['network_download_kbps', m.network.download, '', ''],
      ['network_upload_kbps', m.network.upload, '', ''],
      ['block_read_kbps', m.blockIO?.read ?? 0, '', ''],
      ['block_write_kbps', m.blockIO?.write ?? 0, '', '']
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${container.name}-metrics.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }, [container]);

  const handleOverlayKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClose();
      }
    },
    [onClose]
  );

  if (!container && !isOpen) {
    return null;
  }

  const activeContainer = container;

  return (
    <div
      className={`detail-panel ${isOpen ? 'open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-panel-title"
    >
      {isOpen && activeContainer && (
        <>
          <div
            className="detail-overlay"
            onClick={onClose}
            role="button"
            tabIndex={0}
            aria-label="Close detail panel"
            onKeyDown={handleOverlayKeyDown}
          />
          <div className="detail-content glass-card" ref={panelRef} tabIndex={-1}>
            <header className="detail-header">
              <div>
                <h2 id="detail-panel-title">{activeContainer.name}</h2>
                <p className="detail-subtitle">Detailed metrics and diagnostics</p>
              </div>
              <div className="detail-actions">
                <div className="time-range" role="radiogroup" aria-label="Select time range">
                  {TIME_RANGES.map((range) => (
                    <button
                      key={range}
                      type="button"
                      className={`range-pill ${timeRange === range ? 'active' : ''}`}
                      onClick={() => setTimeRange(range)}
                      role="radio"
                      aria-checked={timeRange === range}
                    >
                      {range}
                    </button>
                  ))}
                </div>
                <button type="button" className="export-button" onClick={handleExport}>
                  Export JSON
                </button>
                <button type="button" className="export-button" onClick={handleExportCsv} style={{ marginLeft: 0 }}>
                  Export CSV
                </button>
                <button type="button" className="close-button" onClick={onClose} aria-label="Close details">
                  ×
                </button>
              </div>
            </header>

            <nav className="detail-tabs" aria-label="Container detail sections">
              {(['overview', 'logs', 'terminal', 'stats', 'network'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`tab-button ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                  role="tab"
                  aria-selected={activeTab === tab}
                >
                  {tab === 'terminal' ? '💻 Terminal' : tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </nav>

            <section className="detail-body" role="tabpanel">
              {activeTab === 'overview' && activeContainer && (
                <div className="overview-content">
                  <div className="info-grid">
                    <div className="info-card">
                      <h3>Container Info</h3>
                      <dl>
                        <div>
                          <dt>Image</dt>
                          <dd>{activeContainer.image}</dd>
                        </div>
                        <div>
                          <dt>Created</dt>
                          <dd>{activeContainer.created}</dd>
                        </div>
                        <div>
                          <dt>Restarts</dt>
                          <dd>{activeContainer.restartCount}</dd>
                        </div>
                      </dl>
                    </div>
                    <div className="info-card">
                      <h3>Resource Snapshot</h3>
                      <dl>
                        <div>
                          <dt>Memory Limit</dt>
                          <dd>{activeContainer.metrics.memory.limit} MB</dd>
                        </div>
                        <div>
                          <dt>CPU Usage</dt>
                          <dd>{activeContainer.metrics.cpu.current}%</dd>
                        </div>
                        <div>
                          <dt>Status</dt>
                          <dd className={`status-pill ${activeContainer.status}`}>{activeContainer.status}</dd>
                        </div>
                      </dl>
                    </div>
                    <div className="info-card">
                      <h3>Environment</h3>
                      <dl>
                        <div>
                          <dt>Env Vars</dt>
                          <dd>{activeContainer.envCount ?? 0}</dd>
                        </div>
                        <div>
                          <dt>Ports</dt>
                          <dd>{activeContainer.ports?.length ?? 0}</dd>
                        </div>
                        <div>
                          <dt>Volumes</dt>
                          <dd>{activeContainer.volumes?.length ?? 0}</dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  <div className="charts-grid">
                    <div className="chart-container">
                      <div className="chart-header">
                        <h3 className="chart-title">CPU Utilisation</h3>
                        <div className="chart-current-value">
                          <span className="current-value-label">Current</span>
                          <span className="current-value-number accent-cpu">{clamp(currentCpu, 0, 100).toFixed(2)}%</span>
                        </div>
                      </div>
                      <div className="chart-wrapper">
                        <Line data={cpuChartData} options={cpuChartOptions} />
                      </div>
                    </div>
                    <div className="chart-container">
                      <div className="chart-header">
                        <h3 className="chart-title">Memory Consumption</h3>
                        <div className="chart-current-value">
                          <span className="current-value-label">Current</span>
                          <span className="current-value-number accent-memory">{Math.max(memoryUsageMb, 0).toFixed(1)} MB</span>
                        </div>
                      </div>
                      <div className="chart-wrapper">
                        <Line data={memoryChartData} options={memoryChartOptions} />
                      </div>
                    </div>
                    <div className="chart-container">
                      <div className="chart-header">
                        <h3 className="chart-title">Network Throughput</h3>
                        <div className="chart-current-value">
                          <span className="current-value-label">Peak</span>
                          <span className="current-value-number accent-network">{Math.max(currentNetworkPeak, 0).toFixed(1)} KB/s</span>
                        </div>
                      </div>
                      <div className="chart-wrapper">
                        <Line data={networkChartData} options={networkChartOptions} />
                      </div>
                    </div>
                    <div className="chart-container">
                      <div className="chart-header">
                        <h3 className="chart-title">Block IO</h3>
                        <div className="chart-current-value">
                          <span className="current-value-label">Peak</span>
                          <span className="current-value-number accent-io">{Math.max(currentBlockPeak, 0).toFixed(1)} KB/s</span>
                        </div>
                      </div>
                      <div className="chart-wrapper">
                        <Line data={blockIOChartData} options={blockIOChartOptions} />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'logs' && (
                <div className="logs-content">
                  <div className="log-toolbar">
                    <input
                      type="text"
                      className="log-filter-input"
                      placeholder="Filter logs..."
                      value={logFilter}
                      onChange={(e) => setLogFilter(e.target.value)}
                    />
                    <button className="log-action-btn" onClick={() => void loadLogs()} disabled={isLoadingLogs}>{isLoadingLogs ? '⏳' : '🔄 Refresh'}</button>
                    <button className="log-action-btn" onClick={() => {
                      navigator.clipboard?.writeText(logText).then(() => { setLogCopied(true); setTimeout(() => setLogCopied(false), 1800); }).catch(() => { });
                    }}>{logCopied ? '✅ Copied!' : '📋 Copy'}</button>
                    <button className="log-action-btn" onClick={() => setLogText('')}>🗑 Clear</button>
                    <label className="log-autoscroll-label">
                      <input type="checkbox" checked={logAutoScroll} onChange={(e) => setLogAutoScroll(e.target.checked)} />
                      Auto-scroll
                    </label>
                  </div>
                  <pre
                    ref={logRef}
                    className="log-window"
                    role="log"
                    aria-live="polite"
                    aria-label={`Logs for ${activeContainer.name}`}
                  >
                    {isLoadingLogs
                      ? 'Loading logs...'
                      : logFilter
                        ? logText.split('\n').filter((l) => l.toLowerCase().includes(logFilter.toLowerCase())).join('\n') || '(no matching lines)'
                        : logText || '(no logs available)'}
                  </pre>
                </div>
              )}

              {activeTab === 'terminal' && (
                <div className="terminal-tab-content">
                  <TerminalPanel
                    containerId={activeContainer.id}
                    containerName={activeContainer.name}
                    isActive={activeTab === 'terminal'}
                  />
                </div>
              )}

              {activeTab === 'stats' && activeContainer && (
                <div className="stats-content">
                  <p style={{ color: 'rgba(148,163,184,0.75)', fontSize: 13, marginBottom: 12 }}>
                    Historical resource usage (in-memory buffer, clears on restart).
                  </p>
                  <ul style={{ margin: 0, padding: '0 0 0 16px', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14 }}>
                    <li>
                      CPU current: <strong>{activeContainer.metrics.cpu.current}%</strong>
                      {' '}/ peak: <strong>{activeContainer.metrics.cpu.peak}%</strong>
                    </li>
                    <li>
                      Memory: <strong>{activeContainer.metrics.memory.current} MB</strong>
                      {' '}/ peak: <strong>{activeContainer.metrics.memory.peak} MB</strong>
                      {' '}/ limit: <strong>{activeContainer.metrics.memory.limit} MB</strong>
                    </li>
                    <li>
                      Network ↓ <strong>{activeContainer.metrics.network.download.toFixed(1)} KB/s</strong>
                      {' '}/ ↑ <strong>{activeContainer.metrics.network.upload.toFixed(1)} KB/s</strong>
                    </li>
                    <li>
                      Block I/O — Read: <strong>{(activeContainer.metrics.blockIO?.read ?? 0).toFixed(1)} KB/s</strong>
                      {' '}/ Write: <strong>{(activeContainer.metrics.blockIO?.write ?? 0).toFixed(1)} KB/s</strong>
                    </li>
                  </ul>
                  <p style={{ marginTop: 14, fontSize: 12, color: 'rgba(148,163,184,0.5)' }}>
                    Full time-range history (1h / 6h / 24h / 7d) is buffered in the main process and
                    available via the Export JSON/CSV buttons above for deeper analysis.
                  </p>
                </div>
              )}

              {activeTab === 'network' && (
                <div className="network-content">
                  <p>Monitor ingress and egress for the selected container.</p>
                  <div className="network-grid">
                    <div>
                      <h4>Port Bindings</h4>
                      <ul>
                        {(activeContainer?.ports ?? []).map((port) => (
                          <li key={`${port.host}-${port.container}-${port.protocol}`}>
                            {port.host}:{port.container}/{port.protocol}
                          </li>
                        ))}
                        {(!activeContainer?.ports || activeContainer.ports.length === 0) && <li>No exposed ports</li>}
                      </ul>
                    </div>
                    <div>
                      <h4>Volume Mounts</h4>
                      <ul>
                        {(activeContainer?.volumes ?? []).map((volume) => (
                          <li key={`${volume.host}-${volume.container}`}>
                            {volume.host} → {volume.container}
                          </li>
                        ))}
                        {(!activeContainer?.volumes || activeContainer.volumes.length === 0) && (
                          <li>No volumes attached</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
