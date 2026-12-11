// Standalone mock model server for agent-test real-agent smoke runs.
import { createMockServer } from '../lib/local-server/server.js';
import { createMockModelEngine } from '../lib/mock/engine.js';

const text = process.env.MOCK_TEXT ?? 'agent-test-ok';
const engine = createMockModelEngine({ mode: 'scripted', steps: [{ emit: { text } }] }, { seed: 7 });
const server = createMockServer({ host: '127.0.0.1', port: 0 });
await server.start();
server.setEngine(engine);
process.stdout.write(JSON.stringify({ ready: true, baseURL: server.baseURL }) + '\n');
const interval = setInterval(() => { /* keep alive */ }, 60000);
process.on('SIGINT', () => { clearInterval(interval); server.stop().then(() => process.exit(0)); });
process.on('SIGTERM', () => { clearInterval(interval); server.stop().then(() => process.exit(0)); });
