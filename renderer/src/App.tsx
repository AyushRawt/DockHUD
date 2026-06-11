import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DashboardHeader } from './components/DashboardHeader';
import { ContainerCard } from './components/ContainerCard';
import { DetailPanel } from './components/DetailPanel';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { EmptyState } from './components/EmptyState';
import { ErrorBanner } from './components/ErrorBanner';
import { CreateContainerPanel, CreateContainerFormValues } from './components/CreateContainerPanel';
import { ImagesPanel } from './components/ImagesPanel';
import { ComposePanel } from './components/ComposePanel';
import { UpdateBanner } from './components/UpdateBanner';
import { Container, ContainerPortMapping } from './types/Container';
import { mockContainers } from './data/mockContainers';
import './utils/registerCharts';
import './styles/globals.css';
import './i18n';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import './App.css';

type StatusFilter = 'all' | 'running' | 'stopped';
type ViewMode = 'grid' | 'list';

type BridgePortSummary = {
  host?: number | null;
  container?: number | null;
  public?: number | null;
  private?: number | null;
  protocol?: string | null;
  type?: string | null;
};

type BridgeContainerSummary = {
  id: string;
  name?: string;
  image?: string;
  state?: string;
  status?: string;
  created?: number | string;
  restartCount?: number;
  cpuPercent?: number;
  memoryUsageBytes?: number;
  memoryLimitBytes?: number;
  ports?: BridgePortSummary[];
  labels?: Record<string, string>;
  envCount?: number;
  envVars?: string[];
};

type CreateContainerRequest = {
  image: string;
  name?: string;
  ports?: Array<{ hostPort: number | null; containerPort: number | null; protocol: string }>;
  env?: string[];
  volumes?: Array<{ hostPath: string; containerPath: string }>;
  autoStart?: boolean;
};

type DockerBridge = {
  listContainers: () => Promise<Container[]>;
  startContainer?: (id: string) => Promise<void>;
  stopContainer?: (id: string) => Promise<void>;
  restartContainer?: (id: string) => Promise<void>;
  removeContainer?: (id: string, options?: { force?: boolean }) => Promise<void>;
  deleteContainer?: (id: string, options?: { force?: boolean }) => Promise<void>;
  createContainer?: (payload: CreateContainerRequest) => Promise<{ id: string }>;
  renameContainer?: (id: string, name: string) => Promise<void>;
  getLogs?: (id: string, options?: Record<string, unknown>) => Promise<string>;
  subscribeStats?: (id: string, callback: (payload: unknown) => void) => () => void;
  subscribeAlerts?: (callback: (payload: unknown) => void, config?: Record<string, unknown>) => () => void;
};

declare global {
  interface Window {
    drm?: DockerBridge;
    docker?: DockerBridge;
  }
}

const getDockerBridge = (): DockerBridge | null => {
  if (typeof window === 'undefined') {
    return null;
  }

  const candidate = window.drm ?? window.docker ?? null;
  return candidate ?? null;
};

const HISTORY_LENGTH = 20;
const BYTES_PER_MB = 1024 * 1024;

const buildHistory = (value: number) => Array.from({ length: HISTORY_LENGTH }, () => value);

const mapPorts = (ports?: BridgePortSummary[]): ContainerPortMapping[] => {
  if (!ports || ports.length === 0) {
    return [];
  }

  return ports
    .map((port) => {
      const host = port.host ?? port.public ?? null;
      const container = port.container ?? port.private ?? null;
      const protocol = (port.protocol ?? port.type ?? 'tcp') || 'tcp';
      if (host === null && container === null) {
        return null;
      }
      return {
        host,
        container,
        protocol: protocol.toLowerCase()
      } satisfies ContainerPortMapping;
    })
    .filter((value): value is ContainerPortMapping => Boolean(value));
};

const iconProps = {
  width: 16,
  height: 16,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const
};

const SearchIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg {...iconProps} {...props}>
    <circle cx={11} cy={11} r={7} />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

const ClearIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg {...iconProps} {...props}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);

const PlusIcon: React.FC<React.SVGProps<SVGSVGElement>> = (props) => (
  <svg {...iconProps} {...props}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

const normaliseContainerShape = (input: Container | BridgeContainerSummary): Container => {
  if ((input as Container).metrics) {
    const container = input as Container;
    const normalizedState = container.state ?? container.status;
    return {
      ...container,
      state: normalizedState,
      ports: container.ports ?? [],
      labels: container.labels ?? {},
      envVars: container.envVars ?? [],
      envCount: container.envCount ?? container.envVars?.length ?? 0
    };
  }

  const raw = input as BridgeContainerSummary;
  const id = raw.id;
  const name = raw.name ?? raw.id;
  const uptime = raw.status ?? '';
  const cpuCurrent = Math.round(raw.cpuPercent ?? 0);
  const memoryUsageMb = Math.round((raw.memoryUsageBytes ?? 0) / BYTES_PER_MB);
  const rawLimitMb = Math.round((raw.memoryLimitBytes ?? 0) / BYTES_PER_MB);
  const memoryLimitMb = Math.max(rawLimitMb, memoryUsageMb, 1);
  const memoryPercent = memoryLimitMb > 0 ? Math.min(Math.round((memoryUsageMb / memoryLimitMb) * 100), 100) : 0;

  const stateString = (raw.state ?? '').toLowerCase();
  const uptimeLower = uptime.toLowerCase();
  const isRunning = stateString === 'running' || uptimeLower.startsWith('up');
  let status: Container['status'];
  if (!isRunning) {
    status = 'stopped';
  } else if (cpuCurrent >= 85 || memoryPercent >= 90) {
    status = 'warning';
  } else {
    status = 'running';
  }

  const createdISOString = typeof raw.created === 'number'
    ? new Date(raw.created * 1000).toISOString()
    : typeof raw.created === 'string'
      ? raw.created
      : '';

  const ports = mapPorts(raw.ports);
  const labels = raw.labels ?? {};
  const envVars = raw.envVars ?? [];

  return {
    id,
    name,
    image: raw.image ?? 'unknown',
    uptime: uptime || (isRunning ? 'Running' : 'Stopped'),
    created: createdISOString,
    restartCount: raw.restartCount ?? 0,
    status,
    state: status,
    labels,
    envVars,
    envCount: raw.envCount ?? envVars.length ?? 0,
    metrics: {
      cpu: {
        current: cpuCurrent,
        delta: 0,
        peak: cpuCurrent,
        history: buildHistory(cpuCurrent)
      },
      memory: {
        current: memoryUsageMb,
        limit: memoryLimitMb,
        percent: memoryPercent,
        delta: 0,
        peak: memoryUsageMb,
        history: buildHistory(memoryUsageMb)
      },
      network: {
        download: 0,
        upload: 0,
        history: {
          download: buildHistory(0),
          upload: buildHistory(0)
        }
      },
      blockIO: {
        read: 0,
        write: 0,
        history: {
          read: buildHistory(0),
          write: buildHistory(0)
        }
      }
    },
    ports,
    volumes: []
  };
};

type ParsedPortMapping = { hostPort: number | null; containerPort: number; protocol: string };
type ParsedVolumeMapping = { hostPath: string; containerPath: string };

const splitInputLines = (input: string) =>
  input
    .split(/\r?\n|,/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

const parsePortMappingsInput = (portsInput: string): ParsedPortMapping[] => {
  const lines = splitInputLines(portsInput);
  const mappings: ParsedPortMapping[] = [];

  for (const line of lines) {
    const [hostSegment, containerSegmentRaw] = line.includes(':') ? line.split(':', 2) : [null, line];
    const containerAndProtocol = (containerSegmentRaw ?? '').trim();
    if (!containerAndProtocol) {
      continue;
    }

    const [containerPortSegment, protocolSegment] = containerAndProtocol.split('/', 2);
    const containerPort = Number(containerPortSegment);
    if (!Number.isFinite(containerPort) || containerPort <= 0) {
      continue;
    }

    const hostPort = hostSegment !== null ? Number(hostSegment) : null;
    const normalizedHost = Number.isFinite(hostPort) && hostPort! > 0 ? hostPort! : null;
    const protocolRaw = protocolSegment ? protocolSegment.toLowerCase() : 'tcp';
    const protocol = protocolRaw === 'udp' ? 'udp' : 'tcp';

    mappings.push({
      hostPort: normalizedHost,
      containerPort,
      protocol
    });
  }

  return mappings;
};

const parseKeyValueInput = (envInput: string): string[] => {
  const lines = splitInputLines(envInput);
  return lines.filter((line) => line.includes('='));
};

const parseVolumeMappingsInput = (volumesInput: string): ParsedVolumeMapping[] => {
  const lines = splitInputLines(volumesInput);
  return lines
    .map((line) => {
      const [hostPath, containerPath] = line.split(':', 2).map((segment) => segment.trim());
      if (!hostPath || !containerPath) {
        return null;
      }
      return { hostPath, containerPath };
    })
    .filter((mapping): mapping is ParsedVolumeMapping => Boolean(mapping));
};

const App: React.FC = () => {
  const [containers, setContainers] = useState<Container[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [selectedContainer, setSelectedContainer] = useState<Container | null>(null);
  const [isCreatePanelOpen, setIsCreatePanelOpen] = useState<boolean>(false);
  const [isCreatingContainer, setIsCreatingContainer] = useState<boolean>(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // ── Feature 3: Theme Toggle ────────────────────────────────────────────────
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(
    () => localStorage.getItem('drm-theme') !== 'light'
  );

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', isDarkTheme ? 'dark' : 'light');
    localStorage.setItem('drm-theme', isDarkTheme ? 'dark' : 'light');
  }, [isDarkTheme]);

  // ── Feature 8: i18n Language ─────────────────────────────────────────────
  const [currentLang, setCurrentLang] = useState<string>(
    () => localStorage.getItem('drm-lang') ?? 'en'
  );

  const handleLanguageChange = useCallback((lang: string) => {
    import('./i18n').then(({ default: i18n }) => {
      void i18n.changeLanguage(lang);
    }).catch(console.error);
    localStorage.setItem('drm-lang', lang);
    setCurrentLang(lang);
  }, []);

  // ── Feature 6 & 7: Image / Compose panels ─────────────────────────────────
  const [isImagesPanelOpen, setIsImagesPanelOpen] = useState(false);
  const [isComposePanelOpen, setIsComposePanelOpen] = useState(false);

  const dockerBridge = useRef<DockerBridge | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dockerBridge.current) {
      dockerBridge.current = getDockerBridge();
    }
  }, []);

  useEffect(() => {
    if (!isLoading) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setError((previous) => previous ?? 'Request timed out');
      setIsLoading(false);
    }, 10000);

    return () => window.clearTimeout(timeoutId);
  }, [isLoading]);

  const loadContainers = useCallback(async (): Promise<void> => {
    try {
      setIsLoading(true);
      setError(null);
      console.log('[App] Loading containers...');

      const bridge = dockerBridge.current ?? getDockerBridge();
      if (!dockerBridge.current && bridge) {
        dockerBridge.current = bridge;
      }

      if (bridge) {
        console.log('[App] Electron bridge detected, calling listContainers...');
        try {
          const containersFromDocker = await bridge.listContainers();

          if (containersFromDocker && containersFromDocker.length > 0) {
            const normalised = containersFromDocker.map(normaliseContainerShape);
            setContainers(normalised);
            console.log('[App] Loaded', containersFromDocker.length, 'containers from Docker');
            setError(null);
          } else {
            console.log('[App] No containers found, showing empty state');
            setContainers([]);
            setError(null);
          }
        } catch (dockerError: unknown) {
          console.error('[App] Docker error:', dockerError);
          const errorMessage =
            (typeof dockerError === 'object' && dockerError && 'message' in dockerError
              ? String((dockerError as { message?: string }).message)
              : String(dockerError)) ?? 'Unknown error';

          if (errorMessage.includes('Docker daemon') || errorMessage.includes('not accessible')) {
            setError('Docker Desktop is not running. Please start Docker Desktop and click Refresh.');
          } else if (errorMessage.includes('ECONNRESET') || errorMessage.includes('pipe')) {
            setError('Cannot connect to Docker. Make sure Docker Desktop is installed and running.');
          } else if (errorMessage.includes('No handler registered')) {
            setError('Application is starting up. Please wait and try refreshing.');
          } else {
            setError(`Docker connection failed: ${errorMessage}`);
          }

          console.log('[App] Falling back to mock data for development');
          setContainers(mockContainers);
        }
      } else {
        console.log('[App] No Electron bridge, running in browser mode with mock data');
        await new Promise((resolve) => setTimeout(resolve, 500));
        setContainers(mockContainers.map(normaliseContainerShape));
        setError(null);
      }
    } catch (err: unknown) {
      console.error('[App] Unexpected error in loadContainers:', err);
      setError('An unexpected error occurred. Please refresh the page.');
      setContainers(mockContainers.map(normaliseContainerShape));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadContainers();
  }, [loadContainers]);

  useEffect(() => {
    if (!selectedContainer) {
      return;
    }
    const updated = containers.find((item) => item.id === selectedContainer.id);
    if (updated && updated !== selectedContainer) {
      setSelectedContainer(updated);
    }
  }, [containers, selectedContainer]);

  const kpiMetrics = useMemo(() => {
    const total = containers.length;
    const runningList = containers.filter((container) => (container.state ?? container.status) === 'running');
    const running = runningList.length;
    const stopped = total - running;

    const sumCpu = runningList.reduce((sum, container) => {
      const metric = container.cpuPercent ?? container.metrics?.cpu?.current ?? 0;
      return sum + metric;
    }, 0);

    const sumMemory = runningList.reduce((sum, container) => {
      const metric = container.memoryPercent ?? container.metrics?.memory?.percent;
      const value = typeof metric === 'number' ? metric : container.metrics?.memory?.current ?? 0;
      return sum + value;
    }, 0);

    const systemCPU = running > 0 ? Math.round(sumCpu / running) : 0;
    const systemMemory = running > 0 ? Math.round(sumMemory / running) : 0;

    return {
      total,
      running,
      stopped,
      systemCPU,
      systemMemory
    };
  }, [containers]);

  const sortedContainers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();

    let filtered = [...containers];

    if (statusFilter === 'running') {
      filtered = filtered.filter((container) => (container.state ?? container.status) === 'running');
    } else if (statusFilter === 'stopped') {
      filtered = filtered.filter((container) => (container.state ?? container.status) !== 'running');
    }

    if (term.length > 0) {
      filtered = filtered.filter((container) => {
        const name = container.name?.toLowerCase() ?? '';
        const image = container.image?.toLowerCase() ?? '';
        return name.includes(term) || image.includes(term);
      });
    }

    return filtered;
  }, [containers, searchTerm, statusFilter]);

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    void loadContainers().finally(() => {
      window.setTimeout(() => setIsRefreshing(false), 500);
    });
  }, [loadContainers]);

  const handleSettings = () => {
    console.info('Settings action invoked.');
  };

  const handleDelete = useCallback(
    async (container: Container) => {
      const confirmation = window.confirm(
        `Delete ${container.name}? This removes the container permanently and cannot be undone.`
      );
      if (!confirmation) {
        return;
      }

      const bridge = dockerBridge.current ?? getDockerBridge();
      const removeContainer = bridge?.removeContainer ?? bridge?.deleteContainer;
      if (!removeContainer) {
        window.alert('Delete is not available in this environment.');
        return;
      }

      try {
        setIsLoading(true);
        await removeContainer(container.id, { force: false });
        if (selectedContainer?.id === container.id) {
          setSelectedContainer(null);
        }
        await loadContainers();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[App] Delete failed:', error);
        window.alert(`Failed to delete container: ${message}`);
      } finally {
        setIsLoading(false);
      }
    },
    [loadContainers, selectedContainer]
  );

  const handleAction = useCallback(
    async (action: 'logs' | 'terminal' | 'start' | 'stop' | 'restart' | 'delete', container: Container) => {
      console.log(`[App] Action: ${action} on ${container.name}`);

      if (action === 'delete') {
        await handleDelete(container);
        return;
      }

      const bridge = dockerBridge.current ?? getDockerBridge();

      if (!bridge) {
        window.alert(`Cannot ${action} container: running in browser mode`);
        return;
      }

      try {
        setIsLoading(true);

        switch (action) {
          case 'start':
            await bridge.startContainer?.(container.id);
            console.log('[App] Container started');
            break;
          case 'stop':
            await bridge.stopContainer?.(container.id);
            console.log('[App] Container stopped');
            break;
          case 'restart':
            await bridge.restartContainer?.(container.id);
            console.log('[App] Container restarted');
            break;
          case 'logs':
            window.alert('Logs viewer coming soon!');
            break;
          case 'terminal':
            window.alert('Terminal access coming soon!');
            break;
          default:
            break;
        }

        window.setTimeout(() => {
          void loadContainers();
        }, 1000);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[App] Action failed:', error);
        window.alert(`Failed to ${action}: ${message}`);
      } finally {
        setIsLoading(false);
      }
    },
    [handleDelete, loadContainers]
  );

  const handleRename = useCallback(
    async (container: Container, nextName: string): Promise<void> => {
      const trimmed = nextName.trim();
      if (!trimmed || trimmed === container.name) {
        return;
      }

      const bridge = dockerBridge.current ?? getDockerBridge();
      if (!bridge?.renameContainer) {
        throw new Error('Rename is not available in this environment.');
      }

      try {
        await bridge.renameContainer(container.id, trimmed);
        await loadContainers();
        if (selectedContainer?.id === container.id) {
          setSelectedContainer((previous) => (previous ? { ...previous, name: trimmed } : previous));
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[App] Rename failed:', error);
        throw new Error(message);
      }
    },
    [loadContainers, selectedContainer]
  );

  const handleOpenCreatePanel = useCallback(() => {
    setCreateError(null);
    setIsCreatePanelOpen(true);
  }, []);

  const handleCloseCreatePanel = useCallback(() => {
    if (isCreatingContainer) {
      return;
    }
    setIsCreatePanelOpen(false);
  }, [isCreatingContainer]);

  const handleCreateContainer = useCallback(
    async (values: CreateContainerFormValues) => {
      const bridge = dockerBridge.current ?? getDockerBridge();
      if (!bridge?.createContainer) {
        setCreateError('Container creation is not available in this environment.');
        return;
      }

      const ports = parsePortMappingsInput(values.ports);
      if (values.ports.trim().length > 0 && ports.length === 0) {
        setCreateError('Ports must use host:container or host:container/protocol format.');
        return;
      }

      const env = parseKeyValueInput(values.env);
      const volumes = parseVolumeMappingsInput(values.volumes);

      try {
        setIsCreatingContainer(true);
        setCreateError(null);
        await bridge.createContainer({
          image: values.image.trim(),
          name: values.name.trim() || undefined,
          ports,
          env,
          volumes,
          autoStart: values.autoStart
        });
        setIsCreatePanelOpen(false);
        await loadContainers();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[App] Create container failed:', error);
        setCreateError(message);
      } finally {
        setIsCreatingContainer(false);
      }
    },
    [loadContainers]
  );

  useKeyboardShortcuts({
    onRefresh: () => {
      console.log('[App] Keyboard shortcut: Refresh (Cmd/Ctrl+R)');
      handleRefresh();
    },
    onSearch: () => {
      console.log('[App] Keyboard shortcut: Focus search (Cmd/Ctrl+F)');
      searchInputRef.current?.focus();
    },
    onEscape: () => {
      console.log('[App] Keyboard shortcut: Escape');
      if (selectedContainer) {
        setSelectedContainer(null);
      } else if (searchTerm) {
        setSearchTerm('');
      } else if (statusFilter !== 'all') {
        setStatusFilter('all');
      }
    }
  });

  return (
    <div className="app">
      <UpdateBanner />
      <DashboardHeader
        totalContainers={kpiMetrics.total}
        runningContainers={kpiMetrics.running}
        stoppedContainers={kpiMetrics.stopped}
        systemCPU={kpiMetrics.systemCPU}
        systemMemory={kpiMetrics.systemMemory}
        isRefreshing={isRefreshing || isLoading}
        onRefresh={handleRefresh}
        onSettings={handleSettings}
        isDark={isDarkTheme}
        onThemeToggle={() => setIsDarkTheme((prev) => !prev)}
        currentLang={currentLang}
        onLanguageChange={handleLanguageChange}
        onImages={() => setIsImagesPanelOpen(true)}
        onCompose={() => setIsComposePanelOpen(true)}
      />

      <ImagesPanel isOpen={isImagesPanelOpen} onClose={() => setIsImagesPanelOpen(false)} />
      <ComposePanel isOpen={isComposePanelOpen} onClose={() => setIsComposePanelOpen(false)} />

      {error && (
        <ErrorBanner message={error} onRetry={handleRefresh} onDismiss={() => setError(null)} />
      )}

      <div className="controls-bar">
        <div className="search-wrapper">
          <label className="visually-hidden" htmlFor="container-search">
            Search containers
          </label>
          <span className="search-icon" aria-hidden="true">
            <SearchIcon focusable="false" />
          </span>
          <input
            id="container-search"
            ref={searchInputRef}
            type="search"
            placeholder="Search containers... (Cmd+F)"
            className="search-input"
            value={searchTerm}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(event.target.value)}
            aria-label="Search containers"
            autoComplete="off"
          />
          {searchTerm && (
            <button className="search-clear" onClick={() => setSearchTerm('')} aria-label="Clear search">
              <ClearIcon aria-hidden="true" focusable="false" />
            </button>
          )}
        </div>

        <div className="controls-actions">
          <div className="filter-pills" role="radiogroup" aria-label="Filter by status">
            <button
              type="button"
              className={`filter-pill ${statusFilter === 'all' ? 'active' : ''}`}
              onClick={() => setStatusFilter('all')}
              role="radio"
              aria-checked={statusFilter === 'all'}
            >
              All ({kpiMetrics.total})
            </button>
            <button
              type="button"
              className={`filter-pill ${statusFilter === 'running' ? 'active' : ''}`}
              onClick={() => setStatusFilter('running')}
              role="radio"
              aria-checked={statusFilter === 'running'}
            >
              Running ({kpiMetrics.running})
            </button>
            <button
              type="button"
              className={`filter-pill ${statusFilter === 'stopped' ? 'active' : ''}`}
              onClick={() => setStatusFilter('stopped')}
              role="radio"
              aria-checked={statusFilter === 'stopped'}
            >
              Stopped ({kpiMetrics.stopped})
            </button>
          </div>

          <div className="view-toggle" role="group" aria-label="Toggle layout view">
            <button
              type="button"
              className={viewMode === 'grid' ? 'active' : ''}
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
            >
              Grid
            </button>
            <button
              type="button"
              className={viewMode === 'list' ? 'active' : ''}
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
            >
              List
            </button>
          </div>

          <button type="button" className="create-button" onClick={handleOpenCreatePanel}>
            <PlusIcon aria-hidden="true" focusable="false" />
            Create Container
          </button>
        </div>
      </div>

      <div className={`container-grid ${viewMode}`}>
        {isLoading && (
          <>
            <LoadingSkeleton />
            <LoadingSkeleton />
            <LoadingSkeleton />
            <LoadingSkeleton />
          </>
        )}

        {!isLoading && sortedContainers.length === 0 && (
          <EmptyState
            title={
              searchTerm
                ? 'No containers found'
                : statusFilter !== 'all'
                  ? `No ${statusFilter} containers`
                  : 'No containers'
            }
            description={
              searchTerm
                ? `No containers match "${searchTerm}"`
                : statusFilter === 'stopped'
                  ? 'All your containers are currently running'
                  : 'Start some Docker containers to see them here'
            }
            actionLabel={searchTerm || statusFilter !== 'all' ? 'Clear filters' : 'Refresh'}
            onAction={() => {
              if (searchTerm || statusFilter !== 'all') {
                setSearchTerm('');
                setStatusFilter('all');
              } else {
                handleRefresh();
              }
            }}
          />
        )}

        {!isLoading &&
          sortedContainers.map((container) => (
            <ContainerCard
              key={container.id}
              container={container}
              viewMode={viewMode}
              onClick={setSelectedContainer}
              onAction={handleAction}
              onRename={handleRename}
            />
          ))}
      </div>

      <DetailPanel container={selectedContainer} isOpen={Boolean(selectedContainer)} onClose={() => setSelectedContainer(null)} />
      <CreateContainerPanel
        isOpen={isCreatePanelOpen}
        isSubmitting={isCreatingContainer}
        error={createError}
        onClose={handleCloseCreatePanel}
        onSubmit={handleCreateContainer}
      />
    </div>
  );
};

export default App;
