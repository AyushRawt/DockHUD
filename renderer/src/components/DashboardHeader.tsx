import React from 'react';
import './DashboardHeader.css';

interface DashboardHeaderProps {
  totalContainers: number;
  runningContainers: number;
  stoppedContainers: number;
  systemCPU: number;
  systemMemory: number;
  isRefreshing?: boolean;
  onRefresh: () => void;
  onSettings: () => void;
  isDark?: boolean;
  onThemeToggle?: () => void;
  currentLang?: string;
  onLanguageChange?: (lang: string) => void;
  onImages?: () => void;
  onCompose?: () => void;
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const
};

const LogoMark = () => (
  <svg width={28} height={28} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x={2} y={6} width={28} height={20} rx={6} stroke="currentColor" strokeWidth={1.5} />
    <path d="M7 12h18" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
    <path d="M7 16h10" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
    <path d="M7 20h6" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
  </svg>
);

const BoxesIcon = () => (
  <svg {...iconProps}>
    <path d="M3 7h7V3H3v4Z" />
    <path d="M14 7h7V3h-7v4Z" />
    <path d="M3 21h7v-8H3v8Z" />
    <path d="M14 21h7v-8h-7v8Z" />
  </svg>
);

const PlayIcon = () => (
  <svg {...iconProps}>
    <path d="m9 7 8 5-8 5V7Z" />
  </svg>
);

const StopIcon = () => (
  <svg {...iconProps}>
    <rect x={8} y={8} width={8} height={8} rx={1.5} />
  </svg>
);

const CpuIcon = () => (
  <svg {...iconProps}>
    <rect x={5} y={5} width={14} height={14} rx={3} />
    <path d="M9 9h6v6H9V9Z" />
    <path d="M9 2v2" />
    <path d="M15 2v2" />
    <path d="M9 22v-2" />
    <path d="M15 22v-2" />
    <path d="M2 9h2" />
    <path d="M2 15h2" />
    <path d="M22 9h-2" />
    <path d="M22 15h-2" />
  </svg>
);

const MemoryIcon = () => (
  <svg {...iconProps}>
    <rect x={3} y={7} width={18} height={10} rx={2} />
    <path d="M6 7V5" />
    <path d="M10 7V5" />
    <path d="M14 7V5" />
    <path d="M18 7V5" />
    <path d="M6 17v2" />
    <path d="M10 17v2" />
    <path d="M14 17v2" />
    <path d="M18 17v2" />
  </svg>
);

const RefreshIcon = () => (
  <svg {...iconProps}>
    <path d="M21 12a9 9 0 1 0-3 6.7" />
    <path d="M21 12v6h-6" />
  </svg>
);

const SettingsIcon = () => (
  <svg {...iconProps}>
    <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
  </svg>
);

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  totalContainers,
  runningContainers,
  stoppedContainers,
  systemCPU,
  systemMemory,
  isRefreshing = false,
  onRefresh,
  onSettings,
  isDark = true,
  onThemeToggle,
  currentLang = 'en',
  onLanguageChange,
  onImages,
  onCompose
}) => {
  const refreshButtonClass = isRefreshing ? 'header-button is-loading' : 'header-button';

  return (
    <header className="dashboard-header">
      <div className="header-left">
        <div className="logo-wrapper">
          <span className="logo-mark" aria-hidden="true">
            <LogoMark />
          </span>
          <div>
            <h1 className="logo-text dashboard-title">Docker Resource Monitor</h1>
            <p className="logo-subtitle">Real-time container insights</p>
          </div>
        </div>
      </div>

      <div className="header-center" aria-label="Container KPIs">
        <div className="kpi-card">
          <div className="kpi-icon" aria-hidden="true">
            <BoxesIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Total</span>
            <span className="kpi-value">{totalContainers}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" aria-hidden="true">
            <PlayIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Running</span>
            <span className="kpi-value">{runningContainers}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" aria-hidden="true">
            <StopIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Stopped</span>
            <span className="kpi-value">{stoppedContainers}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" aria-hidden="true">
            <CpuIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">CPU</span>
            <span className="kpi-value">{systemCPU}%</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" aria-hidden="true">
            <MemoryIcon />
          </div>
          <div className="kpi-content">
            <span className="kpi-label">Memory</span>
            <span className="kpi-value">{systemMemory}%</span>
          </div>
        </div>
      </div>

      <div className="header-right">
        {onImages && (
          <button
            className="header-button header-button-accent"
            onClick={onImages}
            title="Docker Images"
            aria-label="Manage Docker Images"
          >
            🖼️ Images
          </button>
        )}
        {onCompose && (
          <button
            className="header-button header-button-accent"
            onClick={onCompose}
            title="Docker Compose"
            aria-label="Manage Docker Compose"
          >
            🐙 Compose
          </button>
        )}
        {onLanguageChange && (
          <select
            className="lang-select"
            value={currentLang}
            onChange={(e) => onLanguageChange(e.target.value)}
            aria-label="Select language"
          >
            <option value="en">🇺🇸 EN</option>
            <option value="es">🇪🇸 ES</option>
            <option value="fr">🇫🇷 FR</option>
          </select>
        )}
        {onThemeToggle && (
          <button
            className="header-button"
            onClick={onThemeToggle}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle theme"
          >
            {isDark ? '☀️' : '🌙'}
          </button>
        )}
        <button
          className={refreshButtonClass}
          onClick={onRefresh}
          title="Refresh containers (Cmd+R)"
          aria-label="Refresh containers"
          disabled={isRefreshing}
        >
          <RefreshIcon />
        </button>
        <button
          className="header-button"
          onClick={onSettings}
          title="Settings"
          aria-label="Settings"
        >
          <SettingsIcon />
        </button>
      </div>
    </header>
  );
};
