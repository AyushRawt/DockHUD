import {
  computeCpuPercent,
  computeMemoryUsage,
  computeNetworkDelta,
  computeBlockIODelta
} from '../dockerService.js';

describe('dockerService calculations', () => {
  it('computes CPU percentage using Docker formula', () => {
    const previous = {
      cpu_stats: {
        cpu_usage: { total_usage: 1_000_000 },
        system_cpu_usage: 10_000_000,
        online_cpus: 2
      }
    };
    const current = {
      cpu_stats: {
        cpu_usage: { total_usage: 3_500_000, percpu_usage: [1, 1] },
        system_cpu_usage: 12_000_000,
        online_cpus: 2
      }
    };
    const percent = computeCpuPercent(previous, current);
    expect(percent).toBeCloseTo(250, 1);
  });

  it('derives working set memory by subtracting cache', () => {
    const sample = {
      memory_stats: {
        usage: 500,
        limit: 1000,
        stats: { cache: 100 }
      }
    };
    const memory = computeMemoryUsage(sample);
    expect(memory.usageBytes).toBe(400);
    expect(memory.limitBytes).toBe(1000);
  });

  it('computes network throughput deltas per second', () => {
    const previous = {
      networks: {
        eth0: { rx_bytes: 1000, tx_bytes: 500 }
      }
    };
    const current = {
      networks: {
        eth0: { rx_bytes: 4000, tx_bytes: 3500 }
      }
    };
    const delta = computeNetworkDelta(previous, current, 2);
    expect(delta.rxBytesPerSecond).toBeCloseTo(1500, 5);
    expect(delta.txBytesPerSecond).toBeCloseTo(1500, 5);
  });

  it('calculates block IO deltas per second', () => {
    const previous = {
      blkio_stats: {
        io_service_bytes_recursive: [
          { op: 'Read', value: 1000 },
          { op: 'Write', value: 2000 }
        ]
      }
    };
    const current = {
      blkio_stats: {
        io_service_bytes_recursive: [
          { op: 'Read', value: 3000 },
          { op: 'Write', value: 5000 }
        ]
      }
    };
    const delta = computeBlockIODelta(previous, current, 4);
    expect(delta.readBytesPerSecond).toBeCloseTo(500, 5);
    expect(delta.writeBytesPerSecond).toBeCloseTo(750, 5);
  });
});
