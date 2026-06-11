import { Notification } from 'electron';
import {
  listAllContainersWithBasicStats,
  startContainer,
  stopContainer,
  restartContainer,
  updateLimits,
  removeContainer,
  createContainer,
  renameContainer,
  subscribeToStats,
  getLatestSample,
  getContainerLogs,
  getMetricsHistory,
  listImages,
  pullImage,
  removeImage,
  listComposeProjects,
  composeUp,
  composeDown,
  DockerConnectionError
} from './dockerService.js';

const registeredChannels = new Set();
let cachedIpcMain = null;
const rendererSubscriptions = new Map(); // webContentsId -> Set(containerId)
const containerChannels = new Map(); // containerId -> { unsubscribe, subscribers: Map(webContentsId, { webContents, lastEmit }) }
const alertState = new Map(); // containerId -> Map(metric, state)
let alertConfig = { cpu: 80, memory: 75, durationSec: 10, samplesRequired: 3 };

function clamp(value, min, max) {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

function ensureRendererEntry(webContents) {
  if (!webContents) {
    return null;
  }
  const rendererId = webContents.id;
  if (!rendererSubscriptions.has(rendererId)) {
    rendererSubscriptions.set(rendererId, new Set());
    webContents.once('destroyed', () => cleanupRenderer(rendererId));
  }
  return rendererSubscriptions.get(rendererId);
}

function cleanupRenderer(rendererId) {
  const containerIds = rendererSubscriptions.get(rendererId);
  if (!containerIds) {
    return;
  }
  for (const containerId of containerIds) {
    const channel = containerChannels.get(containerId);
    if (!channel) {
      continue;
    }
    channel.subscribers.delete(rendererId);
    if (channel.subscribers.size === 0) {
      channel.unsubscribe();
      containerChannels.delete(containerId);
    }
  }
  rendererSubscriptions.delete(rendererId);
}

function ensureContainerChannel(containerId, allWebContentsProvider) {
  let channel = containerChannels.get(containerId);
  if (!channel) {
    const unsubscribe = subscribeToStats(containerId, (sample) => {
      evaluateAlerts(sample, allWebContentsProvider);
      const currentChannel = containerChannels.get(containerId);
      if (!currentChannel) {
        return;
      }
      for (const [rendererId, subscriber] of currentChannel.subscribers.entries()) {
        const { webContents } = subscriber;
        if (!webContents || webContents.isDestroyed()) {
          currentChannel.subscribers.delete(rendererId);
          continue;
        }
        const now = Date.now();
        if (now - subscriber.lastEmit < 400) {
          continue;
        }
        subscriber.lastEmit = now;
        webContents.send('drm:stats', sample);
      }
    });
    channel = {
      unsubscribe,
      subscribers: new Map()
    };
    containerChannels.set(containerId, channel);
  }
  return channel;
}

function evaluateAlerts(sample, getAllWebContents) {
  if (!sample?.metrics) {
    return;
  }
  const now = sample.timestamp ?? Date.now();
  const perContainerState = alertState.get(sample.id) ?? new Map();
  const metrics = [
    { key: 'cpu', value: sample.metrics.cpuPercent ?? 0, threshold: alertConfig.cpu },
    { key: 'memory', value: sample.metrics.memoryPercent ?? 0, threshold: alertConfig.memory }
  ];

  for (const metric of metrics) {
    const state = perContainerState.get(metric.key) ?? {
      overCount: 0,
      underCount: 0,
      active: false,
      firstOverTimestamp: null
    };

    if (metric.value >= metric.threshold) {
      state.overCount += 1;
      state.underCount = 0;
      if (state.firstOverTimestamp === null) {
        state.firstOverTimestamp = now;
      }
      const duration = (now - state.firstOverTimestamp) / 1000;
      if (!state.active && state.overCount >= alertConfig.samplesRequired && duration >= alertConfig.durationSec) {
        state.active = true;
        emitAlert(sample, metric, 'triggered', getAllWebContents);
      }
    } else {
      state.overCount = 0;
      state.underCount += 1;
      if (state.active && state.underCount >= alertConfig.samplesRequired) {
        state.active = false;
        emitAlert(sample, metric, 'recovered', getAllWebContents);
      }
      state.firstOverTimestamp = null;
    }

    perContainerState.set(metric.key, state);
  }

  alertState.set(sample.id, perContainerState);
}

function emitAlert(sample, metric, state, getAllWebContents) {
  const payload = {
    id: sample.id,
    name: sample.name,
    metric: metric.key,
    metricValue: metric.value,
    threshold: metric.threshold,
    timestamp: Date.now(),
    state
  };

  for (const webContents of getAllWebContents()) {
    if (!webContents || webContents.isDestroyed()) {
      continue;
    }
    webContents.send('drm:alert', payload);
  }

  if (state === 'triggered' && Notification.isSupported()) {
    new Notification({
      title: `DRM ${metric.key.toUpperCase()} alert`,
      body: `${sample.name ?? sample.id} ${metric.value.toFixed(1)} ≥ ${metric.threshold}`
    }).show();
  }
}

export function registerIpcHandlers({ ipcMain, getWebContents, getAllWebContents }) {
  cachedIpcMain = ipcMain;
  const handlers = [
    {
      channel: 'drm:listContainers',
      handler: async () => {
        try {
          return await listAllContainersWithBasicStats();
        } catch (error) {
          if (error instanceof DockerConnectionError) {
            throw new Error(`${error.message}\n${error.hint}`);
          }
          throw error;
        }
      }
    },
    {
      channel: 'drm:startContainer',
      handler: async (_event, payload) => startContainer(payload?.id)
    },
    {
      channel: 'drm:stopContainer',
      handler: async (_event, payload) => stopContainer(payload?.id)
    },
    {
      channel: 'drm:restartContainer',
      handler: async (_event, payload) => restartContainer(payload?.id)
    },
    {
      channel: 'drm:deleteContainer',
      handler: async (_event, payload) => removeContainer(payload?.id, { force: Boolean(payload?.force) })
    },
    {
      channel: 'drm:renameContainer',
      handler: async (_event, payload) => renameContainer(payload?.id, payload?.name)
    },
    {
      channel: 'drm:createContainer',
      handler: async (_event, payload) => createContainer(payload ?? {})
    },
    {
      channel: 'drm:updateLimits',
      handler: async (_event, payload) => {
        const cpuCores = Number(payload?.cpuCores);
        const memoryMb = Number(payload?.memoryMb);
        if (!payload?.id || !Number.isFinite(cpuCores) || cpuCores <= 0 || !Number.isFinite(memoryMb) || memoryMb <= 0) {
          throw new Error('Invalid limit payload');
        }
        return updateLimits(payload.id, { cpuCores, memoryMb });
      }
    },
    {
      channel: 'drm:subscribeStats',
      handler: async (event, payload) => {
        const containerId = payload?.id;
        if (!containerId) {
          throw new Error('Container id required for stats subscription');
        }
        const rendererSet = ensureRendererEntry(event.sender);
        rendererSet.add(containerId);

        const channel = ensureContainerChannel(containerId, getAllWebContents);
        channel.subscribers.set(event.sender.id, {
          webContents: event.sender,
          lastEmit: 0
        });

        const latest = getLatestSample(containerId);
        if (latest) {
          event.sender.send('drm:stats', latest);
        }
        return true;
      }
    },
    {
      channel: 'drm:unsubscribeStats',
      handler: async (event, payload) => {
        const containerId = payload?.id;
        if (!containerId) {
          return false;
        }
        const rendererId = event.sender.id;
        const rendererSet = rendererSubscriptions.get(rendererId);
        rendererSet?.delete(containerId);
        const channel = containerChannels.get(containerId);
        if (channel) {
          channel.subscribers.delete(rendererId);
          if (channel.subscribers.size === 0) {
            channel.unsubscribe();
            containerChannels.delete(containerId);
          }
        }
        return true;
      }
    },
    {
      channel: 'drm:configureAlerts',
      handler: async (_event, config) => {
        alertConfig = {
          cpu: clamp(Number(config?.cpu ?? 80), 1, 100),
          memory: clamp(Number(config?.memory ?? 75), 1, 100),
          durationSec: clamp(Number(config?.durationSec ?? 10), 1, 120),
          samplesRequired: clamp(Number(config?.samplesRequired ?? 3), 1, 10)
        };
        alertState.clear();
        return alertConfig;
      }
    },
    // ── Feature 1: Logs ───────────────────────────────────────────────────────
    {
      channel: 'drm:getLogs',
      handler: async (_event, payload) => {
        const { id, tail = 200, timestamps = true } = payload ?? {};
        if (!id) throw new Error('Container id required');
        return getContainerLogs(id, { tail, timestamps });
      }
    },
    // ── Feature 4: Historical Metrics ─────────────────────────────────────────
    {
      channel: 'drm:getHistory',
      handler: async (_event, payload) => {
        const { id, sinceSec = 3600 } = payload ?? {};
        if (!id) throw new Error('Container id required');
        return getMetricsHistory(id, sinceSec);
      }
    },
    // ── Feature 6: Image Management ───────────────────────────────────────────
    {
      channel: 'drm:listImages',
      handler: async () => listImages()
    },
    {
      channel: 'drm:pullImage',
      handler: async (_event, payload) => {
        const { name, tag = 'latest' } = payload ?? {};
        if (!name) throw new Error('Image name required');
        return pullImage(name, tag);
      }
    },
    {
      channel: 'drm:removeImage',
      handler: async (_event, payload) => {
        const { id, force = false } = payload ?? {};
        if (!id) throw new Error('Image id required');
        return removeImage(id, Boolean(force));
      }
    },
    // ── Feature 7: Docker Compose ─────────────────────────────────────────────
    {
      channel: 'drm:listCompose',
      handler: async () => listComposeProjects()
    },
    {
      channel: 'drm:composeUp',
      handler: async (_event, payload) => {
        if (!payload?.projectDir) throw new Error('projectDir required');
        return composeUp(payload.projectDir);
      }
    },
    {
      channel: 'drm:composeDown',
      handler: async (_event, payload) => {
        if (!payload?.projectDir) throw new Error('projectDir required');
        return composeDown(payload.projectDir);
      }
    }
  ];

  for (const { channel, handler } of handlers) {
    if (registeredChannels.has(channel)) {
      ipcMain.removeHandler(channel);
    }
    ipcMain.handle(channel, handler);
    registeredChannels.add(channel);
  }
}

export function teardownIpcHandlers() {
  if (cachedIpcMain) {
    for (const channel of registeredChannels) {
      cachedIpcMain.removeHandler(channel);
    }
  }
  registeredChannels.clear();

  for (const channel of containerChannels.values()) {
    channel.unsubscribe();
  }
  containerChannels.clear();
  rendererSubscriptions.clear();
  alertState.clear();
}
