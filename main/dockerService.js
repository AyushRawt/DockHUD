import Docker from 'dockerode';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SOCKET_PATH = '/var/run/docker.sock';
const HISTORY_MAX_SAMPLES = 86400; // 24h at 1 sample/sec

const mockMode = process.env.DRM_MOCK === 'true' || process.argv.includes('--mock');
console.log('[DockerService] Mock mode:', mockMode ? 'ENABLED' : 'DISABLED');

// Per-container ring buffer: containerId -> sample[]
const metricsHistory = new Map();


export class DockerConnectionError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'DockerConnectionError';
    this.cause = cause;
    this.hint =
      process.platform === 'win32'
        ? 'Ensure Docker Desktop is running and that "Expose daemon on tcp://localhost:2375" is enabled or the named pipe is accessible.'
        : 'Ensure the Docker daemon is running and that your user has permission to access /var/run/docker.sock.';
  }
}

let dockerClient;
let connectionRetries = 0;
const MAX_CONNECTION_RETRIES = 3;
const latestSamples = new Map();
const containerStreams = new Map();
const containerLimitsCache = new Map();
let mockData;

const dbHooks = {
  influx: (sample) => {
    if (process.env.NODE_ENV !== 'production') {
      console.debug('[db:influx-stub]', sample.id, sample.metrics.cpuPercent?.toFixed?.(1));
    }

  },
  sqlite: (sample) => {
    if (process.env.NODE_ENV !== 'production') {
      console.debug('[db:sqlite-stub]', sample.id, sample.metrics.memoryUsageBytes);
    }

  }
};

function persistSample(sample) {
  const mode = process.env.DRM_DB_MODE;
  if (mode === 'influx') {
    dbHooks.influx(sample);
  } else if (mode === 'sqlite' || mode === 'postgres') {
    dbHooks.sqlite(sample);
  }
}

function loadMockData() {
  if (!mockData) {
    const mockPath = path.join(__dirname, 'mock-data/containers.json');
    mockData = JSON.parse(fs.readFileSync(mockPath, 'utf-8'));
  }
  return mockData;
}

function createDockerClient() {
  if (dockerClient) {
    return dockerClient;
  }

  try {
    if (process.platform === 'win32') {
      console.log('[DockerService] Windows detected - trying Docker connection methods...');
      try {
        dockerClient = new Docker();
        console.log('[DockerService] Created Docker client using default Windows method');
      } catch (pipeError) {
        console.warn('[DockerService] Default method failed, trying TCP...', pipeError.message);
        dockerClient = new Docker({
          host: '127.0.0.1',
          port: 2375,
          protocol: 'http'
        });
        console.log('[DockerService] Created Docker client using TCP (localhost:2375)');
      }
    } else {
      dockerClient = new Docker({ socketPath: SOCKET_PATH });
      console.log('[DockerService] Created Docker client for Unix socket:', SOCKET_PATH);
    }

    return dockerClient;
  } catch (error) {
    console.error('[DockerService] Failed to create Docker client:', error);
    throw new DockerConnectionError('Cannot initialize Docker client', error);
  }
}

async function testDockerConnection() {
  const docker = createDockerClient();

  try {
    await docker.ping();
    console.log('[DockerService] Docker connection test: SUCCESS');
    connectionRetries = 0;
    return true;
  } catch (error) {
    connectionRetries += 1;
    console.error(
      `[DockerService] Docker connection test failed (attempt ${connectionRetries}/${MAX_CONNECTION_RETRIES}):`,
      error.message
    );

    if (connectionRetries >= MAX_CONNECTION_RETRIES) {
      throw new DockerConnectionError(
        'Docker daemon is not accessible. Please ensure Docker Desktop is running.',
        error
      );
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
    return false;
  }
}

function translateError(error) {
  if (error instanceof DockerConnectionError) {
    return error;
  }
  if (error?.code === 'ENOENT' || error?.code === 'ECONNREFUSED') {
    return new DockerConnectionError('Docker engine socket is not reachable.', error);
  }
  return error;
}

async function getContainer(id) {
  if (!id) {
    throw new Error('Container id is required');
  }
  if (mockMode) {
    return { id };
  }
  const docker = createDockerClient();
  return docker.getContainer(id);
}

function ensureElapsedSeconds(previousTimestamp, currentTimestamp) {
  const delta = (currentTimestamp - previousTimestamp) / 1000;
  return delta > 0 ? delta : 1;
}

function extractNetworkTotals(sample) {
  const networks = sample?.networks ?? sample?.network ?? {};
  return Object.values(networks).reduce(
    (acc, iface) => {
      acc.rx += iface?.rx_bytes ?? 0;
      acc.tx += iface?.tx_bytes ?? 0;
      return acc;
    },
    { rx: 0, tx: 0 }
  );
}

function extractBlkioTotals(sample) {
  const entries = sample?.blkio_stats?.io_service_bytes_recursive ?? [];
  return entries.reduce(
    (acc, row) => {
      const op = row?.op?.toLowerCase();
      if (op === 'read') {
        acc.read += row?.value ?? 0;
      }
      if (op === 'write') {
        acc.write += row?.value ?? 0;
      }
      return acc;
    },
    { read: 0, write: 0 }
  );
}

function normalisePortMappings(portList) {
  if (!Array.isArray(portList) || portList.length === 0) {
    return [];
  }

  return portList
    .map((port) => {
      const host = typeof port.PublicPort === 'number' ? port.PublicPort : null;
      const container = typeof port.PrivatePort === 'number' ? port.PrivatePort : null;
      if (host === null && container === null) {
        return null;
      }
      return {
        host,
        container,
        protocol: (port.Type ?? 'tcp').toLowerCase()
      };
    })
    .filter(Boolean);
}
export function computeCpuPercent(previous, current) {
  if (!previous || !current) {
    return 0;
  }
  const prevTotal = previous?.cpu_stats?.cpu_usage?.total_usage ?? 0;
  const currTotal = current?.cpu_stats?.cpu_usage?.total_usage ?? 0;
  const prevSystem = previous?.cpu_stats?.system_cpu_usage ?? 0;
  const currSystem = current?.cpu_stats?.system_cpu_usage ?? 0;
  const cpuDelta = currTotal - prevTotal;
  const systemDelta = currSystem - prevSystem;
  const onlineCpus =
    current?.cpu_stats?.online_cpus ?? current?.cpu_stats?.cpu_usage?.percpu_usage?.length ?? 1;
  if (cpuDelta <= 0 || systemDelta <= 0 || onlineCpus <= 0) {
    return 0;
  }
  return (cpuDelta / systemDelta) * onlineCpus * 100;
}

export function computeMemoryUsage(sample) {
  const usage = sample?.memory_stats?.usage ?? 0;
  const cache = sample?.memory_stats?.stats?.cache ?? 0;
  const limit = sample?.memory_stats?.limit ?? 0;
  const workingSet = Math.max(usage - cache, 0);
  return {
    usageBytes: workingSet,
    limitBytes: limit || 1
  };
}

export function computeNetworkDelta(previous, current, elapsedSeconds) {
  if (!previous || !current) {
    return { rxBytesPerSecond: 0, txBytesPerSecond: 0 };
  }
  const prevTotals = extractNetworkTotals(previous.networks ? previous : previous.stats ?? previous);
  const currTotals = extractNetworkTotals(current.networks ? current : current.stats ?? current);
  const divisor = elapsedSeconds > 0 ? elapsedSeconds : 1;
  return {
    rxBytesPerSecond: Math.max((currTotals.rx - prevTotals.rx) / divisor, 0),
    txBytesPerSecond: Math.max((currTotals.tx - prevTotals.tx) / divisor, 0)
  };
}

export function computeBlockIODelta(previous, current, elapsedSeconds) {
  if (!previous || !current) {
    return { readBytesPerSecond: 0, writeBytesPerSecond: 0 };
  }
  const prevTotals = extractBlkioTotals(previous);
  const currTotals = extractBlkioTotals(current);
  const divisor = elapsedSeconds > 0 ? elapsedSeconds : 1;
  return {
    readBytesPerSecond: Math.max((currTotals.read - prevTotals.read) / divisor, 0),
    writeBytesPerSecond: Math.max((currTotals.write - prevTotals.write) / divisor, 0)
  };
}

function normaliseStats(containerId, rawSample, entry) {
  const timestamp = Date.now();
  const previous = entry.previousRaw;
  const elapsedSeconds = previous ? ensureElapsedSeconds(previous.timestamp, timestamp) : 1;

  const cpuPercent = computeCpuPercent(previous?.data, rawSample);
  const memoryUsage = computeMemoryUsage(rawSample);
  const network = computeNetworkDelta(previous?.data, rawSample, elapsedSeconds);
  const blockIO = computeBlockIODelta(previous?.data, rawSample, elapsedSeconds);

  const payload = {
    id: containerId,
    name: entry.name ?? containerId,
    timestamp,
    metrics: {
      cpuPercent,
      memoryUsageBytes: memoryUsage.usageBytes,
      memoryLimitBytes: memoryUsage.limitBytes,
      memoryPercent: memoryUsage.limitBytes ? (memoryUsage.usageBytes / memoryUsage.limitBytes) * 100 : 0,
      network,
      blockIO: {
        readBytesPerSecond: blockIO.readBytesPerSecond,
        writeBytesPerSecond: blockIO.writeBytesPerSecond
      }
    }
  };

  entry.previousRaw = {
    data: rawSample,
    timestamp
  };
  latestSamples.set(containerId, payload);
  persistSample(payload);

  // Push to per-container ring buffer for historical metrics
  let history = metricsHistory.get(containerId);
  if (!history) {
    history = [];
    metricsHistory.set(containerId, history);
  }
  history.push(payload);
  if (history.length > HISTORY_MAX_SAMPLES) {
    history.shift();
  }

  return payload;
}

async function startDockerStream(containerId, entry) {
  if (entry.stream || entry.pollTimer) {
    return;
  }
  if (mockMode) {
    const { stats } = loadMockData();
    const sequence = stats[containerId] ?? [];
    let index = 0;
    entry.pollTimer = setInterval(() => {
      const sample = sequence[index % Math.max(sequence.length, 1)] ?? sequence[0];
      index += 1;
      const metrics = {
        cpuPercent: sample?.metrics?.cpuPercent ?? 0,
        memoryUsageBytes: sample?.metrics?.memoryUsageBytes ?? 0,
        memoryLimitBytes: sample?.metrics?.memoryLimitBytes ?? 1,
        memoryPercent:
          sample?.metrics?.memoryLimitBytes
            ? (sample.metrics.memoryUsageBytes / sample.metrics.memoryLimitBytes) * 100
            : 0,
        network: sample?.metrics?.network ?? { rxBytesPerSecond: 0, txBytesPerSecond: 0 },
        blockIO: sample?.metrics?.blockIO ?? { readBytesPerSecond: 0, writeBytesPerSecond: 0 }
      };
      const payload = {
        id: containerId,
        name: entry.name ?? containerId,
        timestamp: Date.now(),
        metrics
      };
      latestSamples.set(containerId, payload);
      persistSample(payload);
      entry.subscribers.forEach((fn) => fn(payload));
    }, 1000);
    return;
  }

  try {
    const docker = createDockerClient();
    const container = docker.getContainer(containerId);
    const details = await container.inspect();
    entry.name = details?.Name?.replace('/', '') ?? details?.Name ?? containerId;
    const stream = await container.stats({ stream: true });
    entry.stream = stream;
    entry.buffer = '';
    stream.on('data', (chunk) => {
      entry.buffer += chunk.toString();
      const parts = entry.buffer.split('\n');
      entry.buffer = parts.pop();
      for (const part of parts) {
        if (!part.trim()) {
          continue;
        }
        try {
          const parsed = JSON.parse(part);
          const normalised = normaliseStats(containerId, parsed, entry);
          entry.subscribers.forEach((fn) => fn(normalised));
        } catch (error) {
          console.warn('Failed to parse Docker stats chunk', error);
        }
      }
    });
    stream.on('error', (error) => {
      console.error('Docker stats stream error, switching to polling', error);
      stopStream(containerId, entry);
      startPolling(containerId, entry);
    });
    stream.on('end', () => {
      stopStream(containerId, entry);
    });
  } catch (error) {
    console.error('Unable to start stats stream, falling back to polling', error);
    startPolling(containerId, entry);
  }
}

function startPolling(containerId, entry) {
  if (entry.pollTimer) {
    return;
  }
  if (mockMode) {
    return;
  }
  entry.pollTimer = setInterval(async () => {
    try {
      const container = await getContainer(containerId);
      const stats = await container.stats({ stream: false });
      const normalised = normaliseStats(containerId, stats, entry);
      entry.subscribers.forEach((fn) => fn(normalised));
    } catch (error) {
      console.error('Failed to poll Docker stats', error);
    }
  }, 1000);
}

function stopStream(containerId, entry) {
  if (entry.stream) {
    try {
      entry.stream.destroy();
    } catch (error) {
      console.warn('Failed to destroy stats stream', error);
    }
    entry.stream = null;
  }
  if (entry.pollTimer) {
    clearInterval(entry.pollTimer);
    entry.pollTimer = null;
  }
}

function removeEntryIfIdle(containerId, entry) {
  if (entry.subscribers.size === 0) {
    stopStream(containerId, entry);
    containerStreams.delete(containerId);
  }
}

export async function listAllContainersWithBasicStats() {
  if (mockMode) {
    const data = loadMockData();
    return data.containers.map((container) => {
      const latest = (data.stats?.[container.id] ?? []).at(-1);
      const overrides = containerLimitsCache.get(container.id);
      const ports = Array.isArray(container.ports)
        ? container.ports.map((port) => ({
          host: port.host ?? null,
          container: port.container ?? null,
          protocol: (port.protocol ?? 'tcp').toLowerCase()
        }))
        : [];
      return {
        id: container.id,
        name: container.name,
        image: container.image,
        state: container.state,
        status: container.status,
        created: container.created ?? null,
        restartCount: container.restartCount ?? 0,
        cpuPercent: latest?.metrics?.cpuPercent ?? 0,
        memoryUsageBytes: latest?.metrics?.memoryUsageBytes ?? 0,
        memoryLimitBytes: latest?.metrics?.memoryLimitBytes ?? 1,
        limits: overrides ?? container.limits,
        ports,
        labels: container.labels ?? {},
        envCount: container.envCount ?? 0,
        envVars: container.envVars ?? []
      };
    });
  }

  try {
    console.log('[DockerService] Testing Docker connection...');
    let connected = false;
    for (let attempt = 0; attempt < MAX_CONNECTION_RETRIES && !connected; attempt += 1) {
      connected = await testDockerConnection();
      if (!connected && attempt < MAX_CONNECTION_RETRIES - 1) {
        console.log('[DockerService] Retrying connection in 1 second...');
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    if (!connected) {
      throw new DockerConnectionError('Docker connection failed after retries');
    }

    console.log('[DockerService] Listing containers...');
    const docker = createDockerClient();
    const containers = await docker.listContainers({ all: true });
    console.log('[DockerService] Found', containers.length, 'containers');
    return containers.map((info) => {
      const id = info.Id;
      const latest = latestSamples.get(id);
      const name = info.Names?.[0]?.replace('/', '') ?? info.Id;
      const cachedLimits = containerLimitsCache.get(id) ?? {};
      return {
        id,
        name,
        image: info.Image,
        state: info.State,
        status: info.Status,
        created: info.Created,
        restartCount: info.RestartCount ?? 0,
        cpuPercent: latest?.metrics?.cpuPercent ?? 0,
        memoryUsageBytes: latest?.metrics?.memoryUsageBytes ?? 0,
        memoryLimitBytes: latest?.metrics?.memoryLimitBytes ?? 1,
        limits: cachedLimits,
        ports: normalisePortMappings(info.Ports ?? []),
        labels: info.Labels ?? {},
        envCount: 0,
        envVars: []
      };
    });
  } catch (error) {
    console.error('[DockerService] Error listing containers:', error);
    throw translateError(error);
  }
}

export async function inspectContainer(id) {
  if (mockMode) {
    return loadMockData().containers.find((item) => item.id === id) ?? null;
  }
  try {
    const container = await getContainer(id);
    return container.inspect();
  } catch (error) {
    throw translateError(error);
  }
}

export async function startContainer(id) {
  if (mockMode) {
    return true;
  }
  try {
    const container = await getContainer(id);
    await container.start();
    return true;
  } catch (error) {
    throw translateError(error);
  }
}

export async function stopContainer(id) {
  if (mockMode) {
    return true;
  }
  try {
    const container = await getContainer(id);
    await container.stop();
    return true;
  } catch (error) {
    throw translateError(error);
  }
}

export async function restartContainer(id) {
  if (mockMode) {
    return true;
  }
  try {
    const container = await getContainer(id);
    await container.restart();
    return true;
  } catch (error) {
    throw translateError(error);
  }
}

export async function removeContainer(id, options = {}) {
  if (!id) {
    throw new Error('Container id required');
  }

  const cleanup = () => {
    const entry = containerStreams.get(id);
    if (entry) {
      stopStream(id, entry);
      containerStreams.delete(id);
    }
    latestSamples.delete(id);
    containerLimitsCache.delete(id);
  };

  if (mockMode) {
    const data = loadMockData();
    if (Array.isArray(data.containers)) {
      data.containers = data.containers.filter((container) => container.id !== id);
    }
    cleanup();
    return true;
  }

  try {
    const container = await getContainer(id);
    await container.remove({ force: Boolean(options.force) });
    cleanup();
    return true;
  } catch (error) {
    throw translateError(error);
  }
}

export async function renameContainer(id, name) {
  if (!id || !name || typeof name !== 'string' || name.trim().length === 0) {
    throw new Error('Container id and name are required');
  }

  const trimmed = name.trim();

  if (mockMode) {
    const data = loadMockData();
    const target = data.containers?.find((container) => container.id === id);
    if (target) {
      target.name = trimmed;
    }
    const sample = latestSamples.get(id);
    if (sample) {
      sample.name = trimmed;
      latestSamples.set(id, sample);
    }
    return true;
  }

  try {
    const container = await getContainer(id);
    await container.rename({ name: trimmed });
    const sample = latestSamples.get(id);
    if (sample) {
      sample.name = trimmed;
      latestSamples.set(id, sample);
    }
    return true;
  } catch (error) {
    throw translateError(error);
  }
}

export async function createContainer(payload = {}) {
  const image = typeof payload.image === 'string' ? payload.image.trim() : '';
  if (!image) {
    throw new Error('Image name is required to create a container');
  }

  const name = typeof payload.name === 'string' ? payload.name.trim() : undefined;
  const autoStart = payload.autoStart !== false;

  const portMappings = Array.isArray(payload.ports)
    ? payload.ports.filter((mapping) => typeof mapping === 'object')
    : [];
  const envVars = Array.isArray(payload.env)
    ? payload.env.filter((value) => typeof value === 'string' && value.trim().length > 0)
    : [];
  const volumeBinds = Array.isArray(payload.volumes)
    ? payload.volumes
      .map((volume) => {
        if (!volume || typeof volume !== 'object') {
          return null;
        }
        const hostPath = typeof volume.hostPath === 'string' ? volume.hostPath.trim() : '';
        const containerPath = typeof volume.containerPath === 'string' ? volume.containerPath.trim() : '';
        if (!hostPath || !containerPath) {
          return null;
        }
        return `${hostPath}:${containerPath}`;
      })
      .filter(Boolean)
    : [];

  if (mockMode) {
    const id = `mock-${Date.now().toString(16)}`;
    const data = loadMockData();
    data.containers = Array.isArray(data.containers) ? data.containers : [];
    data.containers.push({
      id,
      name: name ?? id,
      image,
      state: autoStart ? 'running' : 'created',
      status: autoStart ? 'Up seconds ago' : 'Created',
      ports: portMappings.map((mapping) => ({
        host: mapping.hostPort ?? null,
        container: mapping.containerPort ?? null,
        protocol: (mapping.protocol ?? 'tcp').toLowerCase()
      })),
      labels: {},
      envCount: envVars.length,
      envVars
    });
    return { id };
  }

  try {
    const docker = createDockerClient();

    const exposedPorts = {};
    const portBindings = {};
    for (const mapping of portMappings) {
      const containerPort = Number(mapping.containerPort);
      if (!Number.isFinite(containerPort) || containerPort <= 0) {
        continue;
      }
      const protocol = (mapping.protocol ?? 'tcp').toLowerCase();
      const key = `${containerPort}/${protocol}`;
      exposedPorts[key] = {};
      const hostPort = mapping.hostPort != null ? String(mapping.hostPort) : undefined;
      const binding = {};
      if (hostPort) {
        binding.HostPort = hostPort;
      }
      portBindings[key] = [binding];
    }

    const containerConfig = {
      Image: image,
      name,
      Env: envVars,
      ExposedPorts: Object.keys(exposedPorts).length > 0 ? exposedPorts : undefined,
      HostConfig: {
        PortBindings: Object.keys(portBindings).length > 0 ? portBindings : undefined,
        Binds: volumeBinds.length > 0 ? volumeBinds : undefined
      }
    };

    const container = await docker.createContainer(containerConfig);
    if (autoStart) {
      await container.start();
    }
    const identifier = container.id ?? container.Id ?? '';
    return { id: identifier || name || image };
  } catch (error) {
    throw translateError(error);
  }
}

export async function updateLimits(id, { cpuCores, memoryMb }) {
  if (!id) {
    throw new Error('Container id required');
  }
  const safeCpu = Number.isFinite(cpuCores) ? cpuCores : 0;
  const safeMemory = Number.isFinite(memoryMb) ? memoryMb : 0;
  if (safeCpu <= 0 || safeMemory <= 0) {
    throw new Error('CPU cores and memory must be positive numbers');
  }

  const limits = {
    NanoCPUs: Math.floor(safeCpu * 1e9),
    Memory: Math.floor(safeMemory * 1024 * 1024)
  };

  if (mockMode) {
    containerLimitsCache.set(id, { cpuCores: safeCpu, memoryMb: safeMemory });
    return limits;
  }

  try {
    const container = await getContainer(id);
    await container.update(limits);
    containerLimitsCache.set(id, { cpuCores: safeCpu, memoryMb: safeMemory });
    return limits;
  } catch (error) {
    throw translateError(error);
  }
}

export function subscribeToStats(containerId, listener) {
  if (!containerId || typeof listener !== 'function') {
    throw new Error('Invalid subscription arguments');
  }
  let entry = containerStreams.get(containerId);
  if (!entry) {
    entry = {
      id: containerId,
      subscribers: new Set(),
      stream: null,
      pollTimer: null,
      previousRaw: null,
      buffer: '',
      name: null
    };
    containerStreams.set(containerId, entry);
    void startDockerStream(containerId, entry);
  }
  entry.subscribers.add(listener);

  const latest = latestSamples.get(containerId);
  if (latest) {
    setTimeout(() => listener(latest), 0);
  }

  return () => {
    entry.subscribers.delete(listener);
    removeEntryIfIdle(containerId, entry);
  };
}

export function stopAllStreams() {
  for (const [containerId, entry] of containerStreams.entries()) {
    stopStream(containerId, entry);
    containerStreams.delete(containerId);
  }
}

export function unsubscribeFromStats(containerId, listener) {
  const entry = containerStreams.get(containerId);
  if (!entry) {
    return;
  }
  if (listener) {
    entry.subscribers.delete(listener);
  }
  removeEntryIfIdle(containerId, entry);
}

export function getLatestSample(containerId) {
  return latestSamples.get(containerId);
}

// ─── Feature 1: Container Logs ────────────────────────────────────────────────
const MOCK_LOG_LINES = [
  'Starting application server...',
  'Listening on port 8080',
  'Connected to database: db:5432',
  'GET /healthz 200 1ms',
  'POST /api/data 201 12ms',
  'GET /api/status 200 2ms',
  'Processed 145 items in 320ms',
  'Memory checkpoint: 128 MB used',
  'Cache hit ratio: 94%',
  'GET /api/metrics 200 3ms'
];

export async function getContainerLogs(id, { tail = 200, timestamps = true } = {}) {
  if (!id) throw new Error('Container id required');

  if (mockMode) {
    const now = Date.now();
    return MOCK_LOG_LINES.map((line, i) => {
      const ts = new Date(now - (MOCK_LOG_LINES.length - i) * 2000).toISOString();
      return timestamps ? `${ts} ${line}` : line;
    }).join('\n');
  }

  try {
    const docker = createDockerClient();
    const container = docker.getContainer(id);
    const stream = await container.logs({
      stdout: true,
      stderr: true,
      tail,
      timestamps
    });
    // Dockerode returns a Buffer for non-streaming logs
    const raw = typeof stream === 'string' ? stream : stream.toString('utf8');
    // Strip Docker multiplexed stream headers (8-byte prefix per chunk)
    let output = '';
    let offset = 0;
    const buf = Buffer.isBuffer(stream) ? stream : Buffer.from(raw, 'utf8');
    while (offset < buf.length) {
      if (offset + 8 > buf.length) break;
      const size = buf.readUInt32BE(offset + 4);
      offset += 8;
      output += buf.slice(offset, offset + size).toString('utf8');
      offset += size;
    }
    return output || raw;
  } catch (error) {
    throw translateError(error);
  }
}

// ─── Feature 4: Historical Metrics ────────────────────────────────────────────
export function getMetricsHistory(containerId, sinceSec = 3600) {
  const history = metricsHistory.get(containerId) ?? [];
  if (!sinceSec || sinceSec <= 0) return history;
  const since = Date.now() - sinceSec * 1000;
  return history.filter((sample) => sample.timestamp >= since);
}

// ─── Feature 6: Docker Image Management ───────────────────────────────────────
export async function listImages() {
  if (mockMode) {
    return [
      { id: 'sha256:mock001', name: 'nginx', tag: 'latest', size: 141_000_000, created: Date.now() / 1000 - 86400 },
      { id: 'sha256:mock002', name: 'redis', tag: '7-alpine', size: 28_000_000, created: Date.now() / 1000 - 172800 },
      { id: 'sha256:mock003', name: 'postgres', tag: '15', size: 379_000_000, created: Date.now() / 1000 - 3600 }
    ];
  }
  try {
    const docker = createDockerClient();
    const images = await docker.listImages({ all: false });
    return images.map((img) => {
      const repoTag = img.RepoTags?.[0] ?? '<none>:<none>';
      const [name, tag] = repoTag.split(':');
      return {
        id: img.Id,
        name: name ?? '<none>',
        tag: tag ?? '<none>',
        size: img.Size ?? 0,
        created: img.Created ?? 0
      };
    });
  } catch (error) {
    throw translateError(error);
  }
}

export async function pullImage(name, tag = 'latest') {
  if (!name) throw new Error('Image name is required');
  if (mockMode) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return { status: 'Pull complete (mock)' };
  }
  try {
    const docker = createDockerClient();
    const ref = tag ? `${name}:${tag}` : name;
    await new Promise((resolve, reject) => {
      docker.pull(ref, (err, stream) => {
        if (err) return reject(translateError(err));
        docker.modem.followProgress(stream, (progressErr) => {
          if (progressErr) return reject(translateError(progressErr));
          resolve();
        });
      });
    });
    return { status: `${name}:${tag} pulled successfully` };
  } catch (error) {
    throw translateError(error);
  }
}

export async function removeImage(id, force = false) {
  if (!id) throw new Error('Image id is required');
  if (mockMode) return true;
  try {
    const docker = createDockerClient();
    const image = docker.getImage(id);
    await image.remove({ force });
    return true;
  } catch (error) {
    throw translateError(error);
  }
}

// ─── Feature 7: Docker Compose ────────────────────────────────────────────────
export async function listComposeProjects() {
  if (mockMode) {
    return [
      {
        project: 'my-app',
        containers: [
          { id: 'mock-c1', name: 'my-app_web_1', state: 'running', status: 'Up 2 hours' },
          { id: 'mock-c2', name: 'my-app_db_1', state: 'running', status: 'Up 2 hours' }
        ]
      },
      {
        project: 'monitoring',
        containers: [
          { id: 'mock-c3', name: 'monitoring_prometheus_1', state: 'running', status: 'Up 1 hour' },
          { id: 'mock-c4', name: 'monitoring_grafana_1', state: 'stopped', status: 'Exited (0) 5 minutes ago' }
        ]
      }
    ];
  }

  try {
    const docker = createDockerClient();
    const containers = await docker.listContainers({ all: true });
    const projectMap = new Map();
    for (const c of containers) {
      const project = c.Labels?.['com.docker.compose.project'];
      if (!project) continue;
      if (!projectMap.has(project)) projectMap.set(project, []);
      projectMap.get(project).push({
        id: c.Id,
        name: c.Names?.[0]?.replace('/', '') ?? c.Id,
        state: c.State,
        status: c.Status
      });
    }
    return Array.from(projectMap.entries()).map(([project, containers]) => ({ project, containers }));
  } catch (error) {
    throw translateError(error);
  }
}

function runDockerCompose(args, cwd) {
  return new Promise((resolve, reject) => {
    const proc = spawn('docker', ['compose', ...args], { cwd, shell: true });
    let out = '';
    let err = '';
    proc.stdout?.on('data', (d) => { out += d.toString(); });
    proc.stderr?.on('data', (d) => { err += d.toString(); });
    proc.on('close', (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(err || `docker compose ${args[0]} exited with code ${code}`));
    });
    proc.on('error', reject);
  });
}

export async function composeUp(projectDir) {
  if (!projectDir) throw new Error('Project directory is required');
  if (mockMode) { await new Promise((r) => setTimeout(r, 800)); return 'Started (mock)'; }
  return runDockerCompose(['up', '-d'], projectDir);
}

export async function composeDown(projectDir) {
  if (!projectDir) throw new Error('Project directory is required');
  if (mockMode) { await new Promise((r) => setTimeout(r, 600)); return 'Stopped (mock)'; }
  return runDockerCompose(['down'], projectDir);
}
