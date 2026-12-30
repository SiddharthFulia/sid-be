// ms the thread that asks has worked so far. A Node without threadCpuUsage says how long
// the thread did not rest: that counts waiting for the processor too, so it errs on the
// careful side.
import { performance } from 'perf_hooks';

export const worked = process.threadCpuUsage
  ? () => { const { user, system } = process.threadCpuUsage(); return (user + system) / 1000; }
  : () => performance.eventLoopUtilization().active;
