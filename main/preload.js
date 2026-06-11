const { contextBridge, ipcRenderer } = require('electron');

const isString = (value) => typeof value === 'string' && value.trim().length > 0;
const isFiniteNumber = (value) => Number.isFinite(value) && !Number.isNaN(value);

contextBridge.exposeInMainWorld('drm', {
  listContainers: () => ipcRenderer.invoke('drm:listContainers'),

  startContainer: (id) => {
    if (!isString(id)) {
      return Promise.reject(new Error('Invalid container id'));
    }
    return ipcRenderer.invoke('drm:startContainer', { id });
  },

  stopContainer: (id) => {
    if (!isString(id)) {
      return Promise.reject(new Error('Invalid container id'));
    }
    return ipcRenderer.invoke('drm:stopContainer', { id });
  },

  restartContainer: (id) => {
    if (!isString(id)) {
      return Promise.reject(new Error('Invalid container id'));
    }
    return ipcRenderer.invoke('drm:restartContainer', { id });
  },

  deleteContainer: (id, options = {}) => {
    if (!isString(id)) {
      return Promise.reject(new Error('Invalid container id'));
    }
    return ipcRenderer.invoke('drm:deleteContainer', { id, force: Boolean(options.force) });
  },

  renameContainer: (id, name) => {
    if (!isString(id) || !isString(name)) {
      return Promise.reject(new Error('Invalid rename payload'));
    }
    return ipcRenderer.invoke('drm:renameContainer', { id, name: name.trim() });
  },

  createContainer: (payload) => {
    if (!isString(payload?.image)) {
      return Promise.reject(new Error('Image is required'));
    }

    const normalisedPorts = Array.isArray(payload?.ports)
      ? payload.ports
        .map((mapping) => {
          const containerPort = Number(mapping?.containerPort ?? mapping?.container);
          const hostPort = mapping?.hostPort ?? mapping?.host;
          if (!Number.isFinite(containerPort) || containerPort <= 0) {
            return null;
          }
          const parsedHost = Number(hostPort);
          return {
            containerPort,
            hostPort: Number.isFinite(parsedHost) && parsedHost > 0 ? parsedHost : null,
            protocol: typeof mapping?.protocol === 'string' ? mapping.protocol : 'tcp'
          };
        })
        .filter(Boolean)
      : [];

    const normalisedEnv = Array.isArray(payload?.env)
      ? payload.env
        .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
        .filter((entry) => entry.length > 0)
      : [];

    const normalisedVolumes = Array.isArray(payload?.volumes)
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
          return { hostPath, containerPath };
        })
        .filter(Boolean)
      : [];

    return ipcRenderer.invoke('drm:createContainer', {
      image: payload.image.trim(),
      name: isString(payload?.name) ? payload.name.trim() : undefined,
      ports: normalisedPorts,
      env: normalisedEnv,
      volumes: normalisedVolumes,
      autoStart: payload?.autoStart !== false
    });
  },

  updateLimits: (payload) => {
    if (!isString(payload?.id)) {
      return Promise.reject(new Error('Invalid container id'));
    }
    const cpuCores = Number(payload.cpuCores);
    const memoryMb = Number(payload.memoryMb);
    if (!isFiniteNumber(cpuCores) || cpuCores <= 0) {
      return Promise.reject(new Error('CPU cores must be a positive number'));
    }
    if (!isFiniteNumber(memoryMb) || memoryMb <= 0) {
      return Promise.reject(new Error('Memory must be a positive number'));
    }
    return ipcRenderer.invoke('drm:updateLimits', {
      id: payload.id,
      cpuCores,
      memoryMb
    });
  },

  subscribeStats: (containerId, callback) => {
    if (!isString(containerId) || typeof callback !== 'function') {
      throw new Error('Invalid subscription arguments');
    }
    const channel = 'drm:stats';
    const handler = (_event, payload) => {
      if (payload?.id === containerId) {
        callback(payload);
      }
    };
    ipcRenderer.on(channel, handler);
    void ipcRenderer.invoke('drm:subscribeStats', { id: containerId });
    return () => {
      ipcRenderer.removeListener(channel, handler);
      void ipcRenderer.invoke('drm:unsubscribeStats', { id: containerId });
    };
  },

  subscribeAlerts: (callback, config) => {
    if (typeof callback !== 'function') {
      throw new Error('Alert callback must be a function');
    }

    if (config) {
      const safeConfig = {
        cpu: Number(config.cpu ?? 80),
        memory: Number(config.memory ?? 75),
        durationSec: Number(config.durationSec ?? 10),
        samplesRequired: Number(config.samplesRequired ?? 3)
      };
      void ipcRenderer.invoke('drm:configureAlerts', safeConfig);
    }

    const handler = (_event, payload) => {
      callback(payload);
    };
    ipcRenderer.on('drm:alert', handler);

    return () => {
      ipcRenderer.removeListener('drm:alert', handler);
    };
  },
  unsubscribeStats: (containerId) => {
    if (!isString(containerId)) {
      return;
    }
    void ipcRenderer.invoke('drm:unsubscribeStats', { id: containerId });
  },

  // ── Feature 1: Container Logs ─────────────────────────────────────────────
  getLogs: (id, options = {}) => {
    if (!isString(id)) return Promise.reject(new Error('Container id required'));
    const tail = Number.isFinite(Number(options.tail)) ? Number(options.tail) : 200;
    const timestamps = options.timestamps !== false;
    return ipcRenderer.invoke('drm:getLogs', { id, tail, timestamps });
  },

  // ── Feature 4: Historical Metrics ────────────────────────────────────────
  getHistory: (id, sinceSec = 3600) => {
    if (!isString(id)) return Promise.reject(new Error('Container id required'));
    return ipcRenderer.invoke('drm:getHistory', { id, sinceSec: Number(sinceSec) });
  },

  // ── Feature 6: Image Management ──────────────────────────────────────────
  listImages: () => ipcRenderer.invoke('drm:listImages'),

  pullImage: (name, tag = 'latest') => {
    if (!isString(name)) return Promise.reject(new Error('Image name required'));
    return ipcRenderer.invoke('drm:pullImage', { name: name.trim(), tag: String(tag).trim() || 'latest' });
  },

  removeImage: (id, force = false) => {
    if (!isString(id)) return Promise.reject(new Error('Image id required'));
    return ipcRenderer.invoke('drm:removeImage', { id, force: Boolean(force) });
  },

  // ── Feature 7: Docker Compose ─────────────────────────────────────────────
  listCompose: () => ipcRenderer.invoke('drm:listCompose'),

  composeUp: (projectDir) => {
    if (!isString(projectDir)) return Promise.reject(new Error('projectDir required'));
    return ipcRenderer.invoke('drm:composeUp', { projectDir });
  },

  composeDown: (projectDir) => {
    if (!isString(projectDir)) return Promise.reject(new Error('projectDir required'));
    return ipcRenderer.invoke('drm:composeDown', { projectDir });
  },

  // ── Feature 9: Auto-updater notifications ────────────────────────────────
  onUpdateAvailable: (callback) => {
    if (typeof callback !== 'function') return;
    const handler = (_event, info) => callback(info);
    ipcRenderer.on('drm:updateAvailable', handler);
    return () => ipcRenderer.removeListener('drm:updateAvailable', handler);
  },

  onUpdateDownloaded: (callback) => {
    if (typeof callback !== 'function') return;
    const handler = (_event, info) => callback(info);
    ipcRenderer.on('drm:updateDownloaded', handler);
    return () => ipcRenderer.removeListener('drm:updateDownloaded', handler);
  },

  installUpdate: () => ipcRenderer.invoke('drm:installUpdate')
});
