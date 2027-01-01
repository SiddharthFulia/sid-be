import { success } from '../../helpers/res_helper.js';
import { roomsFigures } from '../../services/rooms/handover.js';
import { publicFigures } from '../../services/dbCopies/index.js';
import { keepsKeys } from '../../services/queues/keys.js';

export const getHealth = (req, res) => {
  // orderKeys: a page may send an order again when it doesn't know whether it arrived (services/queues/keys.js).
  success(res, { uptime: process.uptime(), timestamp: new Date().toISOString(), ...(keepsKeys() && { orderKeys: true }) }, 'OK');
};

export const getStats = (req, res) => {
  const mem = process.memoryUsage();
  success(res, {
    uptime: Math.floor(process.uptime()),
    memory: {
      rss: `${(mem.rss / 1024 / 1024).toFixed(1)} MB`,
      heap: `${(mem.heapUsed / 1024 / 1024).toFixed(1)} MB`,
    },
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    rooms: roomsFigures(),       // what the process of /play said last, null while it is not there
    database: publicFigures(),   // size, and the last copy of it
  });
};
