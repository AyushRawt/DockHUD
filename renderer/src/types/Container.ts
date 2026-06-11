export interface ContainerMetricHistory {
  current: number;
  delta: number;
  peak: number;
  history: number[];
}

export interface MemoryMetricHistory extends ContainerMetricHistory {
  limit: number;
  percent: number;
}

export interface ContainerPortMapping {
  host: number | null;
  container: number | null;
  protocol: string;
}

export interface ContainerLabelMap {
  [key: string]: string;
}

export interface Container {
  id: string;
  name: string;
  status: 'running' | 'stopped' | 'warning';
  state?: 'running' | 'stopped' | 'warning';
  uptime: string;
  image: string;
  created: string;
  restartCount: number;
  metrics: {
    cpu: ContainerMetricHistory;
    memory: MemoryMetricHistory;
    network: {
      download: number;
      upload: number;
      history: { download: number[]; upload: number[] };
    };
    blockIO: {
      read: number;
      write: number;
      history: { read: number[]; write: number[] };
    };
  };
  cpuPercent?: number;
  memoryPercent?: number;
  ports?: ContainerPortMapping[];
  volumes?: Array<{ host: string; container: string }>;
  envCount?: number;
  envVars?: string[];
  labels?: ContainerLabelMap;
}
