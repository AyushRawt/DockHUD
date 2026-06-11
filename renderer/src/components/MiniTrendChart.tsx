import React, { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import type { ChartOptions, ChartDataset, ScriptableContext } from 'chart.js';

interface MiniTrendChartProps {
  data: number[];
  color: string;
  gradient: string;
  ariaLabel: string;
  className?: string;
}

const baseOptions: ChartOptions<'line'> = {
  responsive: true,
  maintainAspectRatio: false,
  animation: {
  duration: 500,
  easing: 'easeOutQuad'
  },
  interaction: {
    mode: 'nearest',
    intersect: false
  },
  elements: {
    line: {
  tension: 0.35,
  borderWidth: 2
    },
    point: {
      radius: 0,
      hitRadius: 0
    }
  },
  plugins: {
    legend: { display: false },
    tooltip: { enabled: false }
  },
  scales: {
    x: {
      display: false
    },
    y: {
      display: false,
      beginAtZero: true
    }
  }
};

const withAlpha = (color: string, alpha: number): string => {
  const normalizedAlpha = Number.isFinite(alpha) ? Math.min(Math.max(alpha, 0), 1) : 1;

  if (color.startsWith('rgba')) {
    return color.replace(
      /rgba\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([^)]+)\)/,
      (_, r, g, b) => `rgba(${r}, ${g}, ${b}, ${normalizedAlpha})`
    );
  }

  if (color.startsWith('rgb')) {
    return color.replace(
      /rgb\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/,
      (_, r, g, b) => `rgba(${r}, ${g}, ${b}, ${normalizedAlpha})`
    );
  }

  if (color.startsWith('#')) {
    const hex = color.slice(1);
    const bigint = Number.parseInt(hex.length === 3 ? hex.replace(/(.)/g, '$1$1') : hex, 16);
    if (Number.isNaN(bigint)) {
      return color;
    }
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${normalizedAlpha})`;
  }

  return color;
};

const createGradient = (ctx: CanvasRenderingContext2D, area: { top: number; bottom: number }, color1: string, color2: string) => {
  const gradient = ctx.createLinearGradient(0, area.top, 0, area.bottom);
  gradient.addColorStop(0, color1);
  gradient.addColorStop(1, color2);
  return gradient;
};

const MiniTrendChartComponent: React.FC<MiniTrendChartProps> = ({ data, color, gradient, ariaLabel, className }) => {
  const labels = useMemo(() => Array.from({ length: data.length }, (_, index) => index + 1), [data.length]);

  const dataset = useMemo<ChartDataset<'line'>>(
    () => ({
      data,
      borderColor: color,
  borderWidth: 2,
      fill: true,
      tension: 0.4,
      pointBackgroundColor: 'transparent',
      pointBorderColor: 'transparent',
      backgroundColor: (context: ScriptableContext<'line'>) => {
        const chartArea = context.chart.chartArea;
        if (!chartArea) {
          return withAlpha(gradient, 0.2);
        }
        const { ctx } = context.chart;
        return createGradient(ctx, chartArea, withAlpha(gradient, 0.55), withAlpha(gradient, 0));
      }
    }),
    [color, data, gradient]
  );

  const chartData = useMemo(
    () => ({
      labels,
      datasets: [dataset]
    }),
    [dataset, labels]
  );

  return (
    <div
      className={className ?? 'sparkline'}
      role="img"
      aria-label={ariaLabel}
      style={className ? undefined : { height: '30px', width: '100%' }}
    >
      <Line data={chartData} options={baseOptions} />
    </div>
  );
};

export const MiniTrendChart = React.memo(
  MiniTrendChartComponent,
  (prevProps, nextProps) =>
    prevProps.color === nextProps.color &&
    prevProps.gradient === nextProps.gradient &&
    prevProps.data.length === nextProps.data.length &&
  prevProps.data.every((value, index) => value === nextProps.data[index]) &&
  prevProps.ariaLabel === nextProps.ariaLabel &&
  prevProps.className === nextProps.className
);

MiniTrendChart.displayName = 'MiniTrendChart';
