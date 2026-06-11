const ensureBridge = () => {
  if (!window?.drm) {
    throw new Error('Renderer bridge unavailable. Ensure preload.js exposed the drm API.');
  }
};

export async function listContainers() {
  ensureBridge();
  return window.drm.listContainers();
}

export async function updateLimits(id, limits) {
  ensureBridge();
  if (!id) {
    throw new Error('Container id required');
  }
  const payload = {
    id,
    cpuCores: Number(limits?.cpuCores ?? 0),
    memoryMb: Number(limits?.memoryMb ?? 0)
  };
  return window.drm.updateLimits(payload);
}

export function subscribeStats(containerId, callback) {
  ensureBridge();
  if (typeof callback !== 'function') {
    throw new Error('Callback is required to subscribe to stats');
  }
  const unsubscribe = window.drm.subscribeStats(containerId, callback);
  return () => {
    try {
      unsubscribe?.();
    } catch (err) {
      console.warn('Failed to unsubscribe stats', err);
    }
  };
}

export function subscribeAlerts(callback, config) {
  ensureBridge();
  if (typeof callback !== 'function') {
    throw new Error('Callback must be a function');
  }
  const unsubscribe = window.drm.subscribeAlerts(callback, config);
  return () => {
    try {
      unsubscribe?.();
    } catch (err) {
      console.warn('Failed to unsubscribe alerts', err);
    }
  };
}

export const containerActions = {
  start(id) {
    ensureBridge();
    return window.drm.startContainer(id);
  },
  stop(id) {
    ensureBridge();
    return window.drm.stopContainer(id);
  },
  restart(id) {
    ensureBridge();
    return window.drm.restartContainer(id);
  }
};
