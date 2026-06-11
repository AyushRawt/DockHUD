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
import './ResourceGraphs.css';

ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);

const palette = {
  border: 'rgba(255, 255, 255, 0.08)',
  grid: 'rgba(148, 163, 184, 0.15)',
  muted: 'rgba(148, 163, 184, 0.75)',
  title: '#f8fafc',
  accent: '#8b5cf6',
  accent2: '#3b82f6',
  accent3: '#06b6d4',
  accent4: '#ef4444'
};

const tooltipBackground = 'rgba(13, 21, 38, 0.92)';

const createGradient = (ctx, area, topColor, bottomColor) => {
  const gradient = ctx.createLinearGradient(0, area.top, 0, area.bottom);
  gradient.addColorStop(0, topColor);
  gradient.addColorStop(1, bottomColor);
  return gradient;
};

const gradientFill = (topColor, bottomColor) => (context) => {
  const { chart } = context;
  const { chartArea } = chart;
  if (!chartArea) {
    return topColor;
  }
  return createGradient(chart.ctx, chartArea, topColor, bottomColor);
};

const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: {
    duration: 750,
    easing: 'easeInOutQuart'
  },
  elements: {
    point: {
      radius: 0,
      hoverRadius: 2
    }
  },
  plugins: {
    legend: {
      display: false
    },
    tooltip: {
      mode: 'index',
      intersect: false,
      backgroundColor: tooltipBackground,
      borderColor: palette.border,
      borderWidth: 1,
      titleColor: palette.title,
      bodyColor: palette.muted,
      padding: 12,
      titleFont: {
        size: 12,
        weight: '600'
      },
      bodyFont: {
        size: 11
      }
    }
  },
  scales: {
    x: {
      ticks: {
        color: palette.muted,
        maxRotation: 0
      },
      grid: {
        color: palette.grid
      }
    },
    y: {
      ticks: {
        color: palette.muted
      },
      grid: {
        color: palette.grid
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
            borderColor: palette.accent,
            backgroundColor: gradientFill('rgba(139, 92, 246, 0.35)', 'rgba(139, 92, 246, 0)'),
            borderWidth: 3,
            tension: 0.4,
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
            borderColor: palette.accent2,
            backgroundColor: gradientFill('rgba(59, 130, 246, 0.32)', 'rgba(59, 130, 246, 0)'),
            borderWidth: 3,
            tension: 0.4,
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
            borderColor: palette.accent3,
            backgroundColor: gradientFill('rgba(6, 182, 212, 0.32)', 'rgba(6, 182, 212, 0)'),
            borderWidth: 3,
            tension: 0.4,
            fill: true
          },
          {
            label: 'TX (KB/s)',
            data: stats.networkTx.map((value) => value / 1024),
            borderColor: palette.accent,
            backgroundColor: gradientFill('rgba(139, 92, 246, 0.28)', 'rgba(139, 92, 246, 0)'),
            borderWidth: 3,
            tension: 0.4,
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
            borderColor: palette.accent2,
            backgroundColor: gradientFill('rgba(59, 130, 246, 0.28)', 'rgba(59, 130, 246, 0)'),
            borderWidth: 3,
            tension: 0.4,
            fill: true
          },
          {
            label: 'Write (KB/s)',
            data: stats.blockWrite.map((value) => value / 1024),
            borderColor: palette.accent4,
            backgroundColor: gradientFill('rgba(239, 68, 68, 0.28)', 'rgba(239, 68, 68, 0)'),
            borderWidth: 3,
            tension: 0.4,
            fill: true
          }
        ]
      }
    };
  }, [stats]);

  if (!charts) {
    return <p className="text-sm text-ink-muted">Waiting for statistics...</p>;
  }

  return (
    <div className="graphs-grid">
      <div className="graph-group">
        <h3 className="graph-title">CPU Utilization</h3>
        <div className="graph-card">
          <Line options={baseOptions} data={charts.cpu} updateMode="resize" />
        </div>
      </div>
      <div className="graph-group">
        <h3 className="graph-title">Memory Working Set</h3>
        <div className="graph-card">
          <Line options={baseOptions} data={charts.memory} updateMode="resize" />
        </div>
      </div>
      <div className="graph-group">
        <h3 className="graph-title">Network Throughput</h3>
        <div className="graph-card">
          <Line options={baseOptions} data={charts.network} updateMode="resize" />
        </div>
      </div>
      <div className="graph-group">
        <h3 className="graph-title">Block I/O</h3>
        <div className="graph-card">
          <Line options={baseOptions} data={charts.blockIO} updateMode="resize" />
        </div>
      </div>
    </div>
  );
}
