import React, { useCallback } from 'react';
import { Container } from '../types/Container';
import { MiniTrendChart } from './MiniTrendChart';
import './ContainerCard.css';

type ContainerCardAction = 'logs' | 'terminal' | 'start' | 'stop' | 'restart' | 'delete';

interface ContainerCardProps {
  container: Container;
  viewMode: 'grid' | 'list';
  onClick: (container: Container) => void;
  onAction: (action: ContainerCardAction, container: Container) => void | Promise<void>;
  onRename: (container: Container, nextName: string) => Promise<void>;
}

const STATUS_LABELS: Record<Container['status'], string> = {
  running: 'Running',
  stopped: 'Stopped',
  warning: 'Warning'
};

const CPU_THEME = { border: '#7D6BDB', gradient: 'rgba(125, 107, 219, 0.12)' } as const;
const NETWORK_THEME = { border: '#4FA9C6', gradient: 'rgba(79, 169, 198, 0.12)' } as const;
const BLOCK_THEME = { border: '#83A0D6', gradient: 'rgba(131, 160, 214, 0.12)' } as const;

const formatPercent = (value: number): string => `${Math.round(value)}%`;

const formatMemory = (valueMb: number): string => {
  if (valueMb >= 1024) {
    return `${(valueMb / 1024).toFixed(1)} GB`;
  }
  return `${Math.round(valueMb)} MB`;
};

const formatRate = (valueMbPerSec: number): string => {
  if (valueMbPerSec >= 1) {
    return `${valueMbPerSec.toFixed(1)} MB/s`;
  }
  return `${Math.round(valueMbPerSec * 1024)} KB/s`;
};

const PencilIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L9 17l-4 1 1-4Z" />
    <path d="m15 5 3 3" />
  </svg>
);

const XIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const CopyIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <rect x={9} y={9} width={11} height={11} rx={2} />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const FileIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
    <path d="M14 2v6h6" />
    <path d="M9 13h6" />
    <path d="M9 17h6" />
  </svg>
);

const TerminalIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="m5 7 5 5-5 5" />
    <path d="M12 19h7" />
  </svg>
);

const StopIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <rect x={8} y={8} width={8} height={8} rx={1} />
  </svg>
);

const PlayIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="m9 7 8 5-8 5V7Z" />
  </svg>
);

const RestartIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12a9 9 0 1 0-3 6.7" />
    <path d="M21 12v6h-6" />
  </svg>
);

const TrashIcon = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 6h18" />
    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
);

export const ContainerCard: React.FC<ContainerCardProps> = React.memo(({
  container,
  viewMode,
  onClick,
  onAction,
  onRename
}) => {
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [pendingName, setPendingName] = React.useState(container.name);
  const [renameError, setRenameError] = React.useState<string | null>(null);

  const handleCardClick = useCallback(() => {
    onClick(container);
  }, [onClick, container]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClick(container);
      }
    },
    [onClick, container]
  );

  const handleAction = useCallback(
    (action: ContainerCardAction, event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onAction(action, container);
    },
    [onAction, container]
  );

  const beginRename = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      setPendingName(container.name);
      setRenameError(null);
      setIsEditingName(true);
    },
    [container.name]
  );

  const cancelRename = useCallback(() => {
    setIsEditingName(false);
    setPendingName(container.name);
    setRenameError(null);
  }, [container.name]);

  const commitRename = useCallback(async () => {
    if (!isEditingName) {
      return;
    }
    const trimmed = pendingName.trim();
    if (!trimmed || trimmed === container.name) {
      cancelRename();
      return;
    }
    try {
      await onRename(container, trimmed);
      setIsEditingName(false);
      setRenameError(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setRenameError(message);
    }
  }, [isEditingName, pendingName, container, onRename, cancelRename]);

  const handleNameKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        void commitRename();
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        cancelRename();
      }
    },
    [commitRename, cancelRename]
  );

  const cpuUsage = container.metrics.cpu.current;
  const memoryPercent = container.metrics.memory.percent;
  const memoryDetail = `${formatMemory(container.metrics.memory.current)} / ${formatMemory(container.metrics.memory.limit)} (${formatPercent(memoryPercent)})`;
  const networkDetail = `↓ ${formatRate(container.metrics.network.download)} / ↑ ${formatRate(container.metrics.network.upload)}`;
  const blockDetail = `R ${formatRate(container.metrics.blockIO.read)} / W ${formatRate(container.metrics.blockIO.write)}`;

  const portsLabel = container.ports && container.ports.length > 0
    ? container.ports
        .map((port) => {
          const host = port.host ?? '�';
          const containerPort = port.container ?? '�';
          return `${host}:${containerPort}${port.protocol ? `/${port.protocol}` : ''}`;
        })
        .join(', ')
    : 'None';

  return (
    <article
      className={`container-card ${viewMode}`}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-pressed="false"
      aria-label={`Open details for ${container.name}`}
      data-status={container.status}
    >
      <header className="card-header">
        <div className="card-name-group">
          {isEditingName ? (
            <div className="name-edit">
              <input
                className="edit-container-name"
                value={pendingName}
                onChange={(event) => setPendingName(event.target.value)}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={handleNameKeyDown}
                onBlur={commitRename}
                autoFocus
              />
              <button
                type="button"
                className="icon-button small"
                onClick={(event) => {
                  event.stopPropagation();
                  cancelRename();
                }}
                aria-label="Cancel rename"
              >
                <XIcon />
              </button>
            </div>
          ) : (
            <div className="card-name-row">
              <h3 className="container-name">{container.name}</h3>
              <button
                type="button"
                className="icon-button small"
                onClick={beginRename}
                aria-label={`Rename ${container.name}`}
              >
                <PencilIcon />
              </button>
            </div>
          )}
          <p className="container-image" aria-label={`Image ${container.image}`}>
            {container.image}
          </p>
        </div>
        <div className="card-status" aria-label={`Status: ${STATUS_LABELS[container.status]}`}>
          <span className={`status-pill ${container.status}`}>{STATUS_LABELS[container.status]}</span>
        </div>
      </header>

      <div className="card-meta">
        <div className="meta-item">
          <span className="meta-label">ID</span>
          <span className="meta-value meta-id">{container.id.slice(0, 12)}</span>
          <button
            type="button"
            className="icon-button small"
            onClick={(event) => {
              event.stopPropagation();
              void navigator.clipboard.writeText(container.id);
            }}
            title="Copy full ID"
            aria-label="Copy container ID"
          >
            <CopyIcon />
          </button>
        </div>
        <div className="meta-item">
          <span className="meta-label">Ports</span>
          <span className="meta-value">{portsLabel}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Uptime</span>
          <span className="meta-value">{container.uptime}</span>
        </div>
      </div>

      <div className="metrics-grid">
        <div className="metric-tile">
          <div className="metric-head">
            <span className="metric-label">CPU</span>
            <span className="metric-stat">{formatPercent(cpuUsage)}</span>
          </div>
          <MiniTrendChart
            data={container.metrics.cpu.history}
            color={CPU_THEME.border}
            gradient={CPU_THEME.gradient}
            ariaLabel={`CPU usage trend for ${container.name}`}
            className="metric-trend"
          />
        </div>

        <div className="metric-tile">
          <div className="metric-head">
            <span className="metric-label">Memory</span>
            <span className="metric-detail">{memoryDetail}</span>
          </div>
          <div className="memory-bar" aria-label={`Memory usage ${memoryDetail}`}>
            <div className="memory-bar-fill" style={{ width: `${Math.min(memoryPercent, 100)}%` }} />
          </div>
        </div>

        <div className="metric-tile">
          <div className="metric-head">
            <span className="metric-label">Network</span>
            <span className="metric-detail">{networkDetail}</span>
          </div>
          <MiniTrendChart
            data={container.metrics.network.history.download}
            color={NETWORK_THEME.border}
            gradient={NETWORK_THEME.gradient}
            ariaLabel={`Network download trend for ${container.name}`}
            className="metric-trend"
          />
        </div>

        <div className="metric-tile">
          <div className="metric-head">
            <span className="metric-label">Block I/O</span>
            <span className="metric-detail">{blockDetail}</span>
          </div>
          <MiniTrendChart
            data={container.metrics.blockIO.history.read}
            color={BLOCK_THEME.border}
            gradient={BLOCK_THEME.gradient}
            ariaLabel={`Block IO trend for ${container.name}`}
            className="metric-trend"
          />
        </div>
      </div>

      {renameError && <div className="inline-error" role="alert">{renameError}</div>}

      <div className="card-actions">
        <button
          type="button"
          className="btn"
          onClick={(event) => handleAction('logs', event)}
          title="View logs"
          aria-label={`View logs for ${container.name}`}
        >
          <FileIcon />
          Logs
        </button>
        <button
          type="button"
          className="btn"
          onClick={(event) => handleAction('terminal', event)}
          title="Open terminal"
          aria-label={`Open terminal for ${container.name}`}
        >
          <TerminalIcon />
          Terminal
        </button>
        {container.state === 'running' ? (
          <>
            <button
              type="button"
              className="btn btn-danger"
              onClick={(event) => handleAction('stop', event)}
              title="Stop container"
              aria-label={`Stop ${container.name}`}
            >
              <StopIcon />
              Stop
            </button>
            <button
              type="button"
              className="btn"
              onClick={(event) => handleAction('restart', event)}
              title="Restart container"
              aria-label={`Restart ${container.name}`}
            >
              <RestartIcon />
              Restart
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={(event) => handleAction('delete', event)}
              title="Delete container"
              aria-label={`Delete ${container.name}`}
              disabled
            >
              <TrashIcon />
              Delete
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-primary"
              onClick={(event) => handleAction('start', event)}
              title="Start container"
              aria-label={`Start ${container.name}`}
            >
              <PlayIcon />
              Start
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={(event) => handleAction('delete', event)}
              title="Delete container"
              aria-label={`Delete ${container.name}`}
            >
              <TrashIcon />
              Delete
            </button>
          </>
        )}
      </div>
    </article>
  );
});

ContainerCard.displayName = 'ContainerCard';
