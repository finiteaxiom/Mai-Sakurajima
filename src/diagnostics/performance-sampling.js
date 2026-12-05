'use strict';

function performanceNowMilliseconds() {
  return Number(process.hrtime.bigint()) / 1e6;
}

function summarizePerformanceSamples(samples) {
  const sorted = samples.slice().sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const medianMs = sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
  const p95Index = Math.max(0, Math.ceil(sorted.length * 0.95) - 1);
  return {
    samplesMs: samples.map((sample) => Number(sample.toFixed(3))),
    medianMs: Number(medianMs.toFixed(3)),
    p95Ms: Number(sorted[p95Index].toFixed(3))
  };
}

function measurePerformanceSync(operation, sampleCount = 5) {
  operation();
  const heapBefore = process.memoryUsage().heapUsed;
  const samples = [];
  for (let index = 0; index < sampleCount; index += 1) {
    const started = performanceNowMilliseconds();
    operation();
    samples.push(performanceNowMilliseconds() - started);
  }
  return {
    ...summarizePerformanceSamples(samples),
    heapUsedBeforeBytes: heapBefore,
    heapUsedAfterBytes: process.memoryUsage().heapUsed
  };
}

async function measurePerformanceAsync(operation, sampleCount = 5) {
  const heapBefore = process.memoryUsage().heapUsed;
  const samples = [];
  for (let index = 0; index < sampleCount; index += 1) {
    const started = performanceNowMilliseconds();
    await operation(index);
    samples.push(performanceNowMilliseconds() - started);
  }
  return {
    ...summarizePerformanceSamples(samples),
    heapUsedBeforeBytes: heapBefore,
    heapUsedAfterBytes: process.memoryUsage().heapUsed
  };
}

module.exports = { measurePerformanceSync, measurePerformanceAsync };
