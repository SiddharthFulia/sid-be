// The agent chat's tool in a process of its own, as in the consumer of its queue. It answers one message with one.
import tools from '../../services/swarm/tools/code.js';

const [tool] = tools;
process.on('message', async ({ nth, ip, workspaceId, ms, ...args }) => {
  let runs = 0;
  const said = await tool.run(args, { workspaceId, ip, signal: ms ? AbortSignal.timeout(ms) : new AbortController().signal, count: () => ++runs }).catch((err) => ({ threw: err.name }));
  process.send({ nth, said });
});
process.send('here');
