import { Container } from '../types/Container';

export const mockContainers: Container[] = [
  {
    id: 'container-1',
    name: 'nginx-gateway',
    status: 'running',
    uptime: '3d 14h 32m',
    image: 'nginx:1.25-alpine',
    created: '2025-10-18T08:44:00Z',
    restartCount: 0,
    metrics: {
      cpu: {
        current: 34,
        delta: 4,
        peak: 35,
        history: [21, 24, 23, 26, 28, 27, 29, 31, 30, 32, 28, 29, 31, 30, 33, 35, 34, 32, 31, 33]
      },
      memory: {
        current: 512,
        limit: 1024,
        percent: 50,
        delta: -3,
        peak: 520,
        history: [460, 472, 480, 495, 502, 498, 506, 510, 515, 520, 518, 516, 514, 513, 511, 509, 508, 507, 508, 512]
      },
      network: {
        download: 22,
        upload: 11,
        history: {
          download: [12, 14, 16, 15, 17, 18, 19, 22, 24, 21, 20, 19, 18, 20, 22, 23, 24, 23, 21, 22],
          upload: [6, 7, 8, 7, 9, 9, 10, 11, 12, 11, 10, 9, 9, 10, 11, 12, 12, 11, 10, 11]
        }
      },
      blockIO: {
        read: 18,
        write: 9,
        history: {
          read: [10, 12, 13, 11, 12, 14, 16, 17, 18, 19, 18, 17, 16, 15, 17, 18, 18, 17, 16, 18],
          write: [5, 6, 6, 5, 6, 7, 8, 8, 9, 9, 8, 8, 7, 7, 8, 9, 9, 8, 7, 9]
        }
      }
    },
    ports: [
      { host: 80, container: 8080, protocol: 'tcp' },
      { host: 443, container: 8443, protocol: 'tcp' }
    ],
    volumes: [
      { host: '/var/lib/nginx', container: '/usr/share/nginx/html' }
    ],
    envCount: 8
  },
  {
    id: 'container-2',
    name: 'mysql-database',
    status: 'running',
    uptime: '6d 02h 05m',
    image: 'mysql:8.0',
    created: '2025-10-15T11:20:00Z',
    restartCount: 1,
    metrics: {
      cpu: {
        current: 59,
        delta: 8,
        peak: 62,
        history: [42, 44, 46, 48, 49, 51, 53, 56, 58, 60, 62, 59, 57, 56, 58, 59, 60, 61, 59, 58]
      },
      memory: {
        current: 1820,
        limit: 2048,
        percent: 89,
        delta: 6,
        peak: 1855,
        history: [1420, 1500, 1550, 1600, 1680, 1720, 1760, 1800, 1825, 1840, 1855, 1840, 1830, 1820, 1835, 1845, 1850, 1840, 1830, 1820]
      },
      network: {
        download: 42,
        upload: 28,
        history: {
          download: [24, 26, 30, 33, 35, 38, 40, 42, 45, 44, 43, 41, 42, 43, 44, 45, 46, 45, 44, 42],
          upload: [16, 18, 20, 21, 23, 25, 26, 28, 30, 29, 28, 27, 28, 29, 29, 30, 31, 30, 29, 28]
        }
      },
      blockIO: {
        read: 54,
        write: 31,
        history: {
          read: [32, 34, 36, 38, 39, 40, 42, 45, 47, 48, 50, 52, 53, 54, 55, 55, 54, 54, 53, 52],
          write: [18, 19, 20, 21, 22, 23, 25, 27, 29, 30, 32, 32, 31, 31, 32, 32, 31, 31, 30, 29]
        }
      }
    },
    ports: [
      { host: 3306, container: 3306, protocol: 'tcp' }
    ],
    volumes: [
      { host: '/var/lib/mysql', container: '/var/lib/mysql' }
    ],
    envCount: 12
  },
  {
    id: 'container-3',
    name: 'redis-cache',
    status: 'warning',
    uptime: '1d 11h 17m',
    image: 'redis:7.2',
    created: '2025-10-22T06:15:00Z',
    restartCount: 2,
    metrics: {
      cpu: {
        current: 78,
        delta: 18,
        peak: 84,
        history: [40, 42, 46, 49, 55, 58, 60, 63, 65, 68, 70, 72, 74, 76, 78, 82, 84, 83, 80, 78]
      },
      memory: {
        current: 820,
        limit: 1024,
        percent: 80,
        delta: 15,
        peak: 825,
        history: [420, 450, 480, 510, 540, 570, 600, 630, 660, 690, 720, 750, 780, 800, 820, 825, 820, 815, 812, 820]
      },
      network: {
        download: 52,
        upload: 48,
        history: {
          download: [22, 24, 26, 28, 31, 34, 37, 40, 43, 46, 49, 52, 55, 54, 53, 52, 51, 52, 52, 52],
          upload: [20, 21, 23, 25, 28, 30, 33, 36, 40, 43, 46, 48, 50, 50, 49, 48, 48, 48, 48, 48]
        }
      },
      blockIO: {
        read: 70,
        write: 48,
        history: {
          read: [20, 22, 25, 27, 30, 34, 38, 42, 46, 50, 54, 58, 62, 65, 68, 70, 72, 71, 70, 70],
          write: [12, 14, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 47, 48, 48, 48, 49, 48, 48, 48]
        }
      }
    },
    ports: [
      { host: 6379, container: 6379, protocol: 'tcp' }
    ],
    envCount: 6
  },
  {
    id: 'container-4',
    name: 'worker-service',
    status: 'running',
    uptime: '9h 43m',
    image: 'node:20-alpine',
    created: '2025-10-24T12:05:00Z',
    restartCount: 0,
    metrics: {
      cpu: {
        current: 41,
        delta: -5,
        peak: 46,
        history: [30, 32, 34, 35, 38, 40, 42, 44, 46, 44, 42, 40, 39, 38, 37, 36, 38, 39, 41, 41]
      },
      memory: {
        current: 420,
        limit: 1024,
        percent: 41,
        delta: -4,
        peak: 520,
        history: [520, 500, 480, 470, 460, 450, 440, 430, 420, 418, 416, 414, 412, 410, 408, 406, 404, 405, 408, 410]
      },
      network: {
        download: 14,
        upload: 9,
        history: {
          download: [8, 9, 10, 12, 13, 14, 15, 15, 16, 16, 15, 14, 13, 13, 13, 13, 14, 14, 14, 14],
          upload: [4, 4, 5, 6, 7, 8, 9, 9, 9, 9, 8, 8, 7, 7, 7, 7, 8, 8, 8, 8]
        }
      },
      blockIO: {
        read: 12,
        write: 7,
        history: {
          read: [8, 9, 10, 11, 12, 12, 12, 12, 13, 13, 12, 11, 11, 11, 11, 11, 11, 12, 12, 12],
          write: [5, 5, 6, 6, 7, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 7, 7, 7, 7]
        }
      }
    },
    envCount: 5
  },
  {
    id: 'container-5',
    name: 'legacy-service',
    status: 'stopped',
    uptime: 'Stopped 2h ago',
    image: 'python:3.11-slim',
    created: '2025-10-10T09:00:00Z',
    restartCount: 5,
    metrics: {
      cpu: {
        current: 0,
        delta: 0,
        peak: 0,
        history: Array(20).fill(0)
      },
      memory: {
        current: 0,
        limit: 1024,
        percent: 0,
        delta: 0,
        peak: 0,
        history: Array(20).fill(0)
      },
      network: {
        download: 0,
        upload: 0,
        history: {
          download: Array(20).fill(0),
          upload: Array(20).fill(0)
        }
      },
      blockIO: {
        read: 0,
        write: 0,
        history: {
          read: Array(20).fill(0),
          write: Array(20).fill(0)
        }
      }
    },
    envCount: 3
  }
];
