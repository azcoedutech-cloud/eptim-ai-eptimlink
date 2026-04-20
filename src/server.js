const { WebSocketServer } = require('ws');
const { listPorts } = require('./ports');
const { compileAndUpload } = require('./compile');

const ALLOWED_ORIGINS = new Set([
  'https://eptim.ai',
  'https://www.eptim.ai',
  'https://eptim.edu',
  'https://www.eptim.edu',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3000',
]);

const PROTOCOL_VERSION = 1;

let wss = null;
let status = { running: false, port: null, connections: 0 };

function startServer({ port = 17261 } = {}) {
  return new Promise((resolve, reject) => {
    wss = new WebSocketServer({
      host: '127.0.0.1',
      port,
      verifyClient: ({ origin }) => {
        if (!origin) return false;
        return ALLOWED_ORIGINS.has(origin);
      },
    });

    wss.on('listening', () => {
      status = { running: true, port, connections: 0 };
      console.log(`EptimLink listening on 127.0.0.1:${port}`);
      resolve();
    });

    wss.on('error', reject);

    wss.on('connection', (ws, req) => {
      status.connections++;
      console.log(`Client connected from ${req.headers.origin}`);

      ws.on('close', () => {
        status.connections--;
      });

      ws.on('message', async (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return ws.send(JSON.stringify({
            type: 'error',
            message: 'Invalid JSON',
          }));
        }

        try {
          await handleMessage(msg, ws);
        } catch (err) {
          ws.send(JSON.stringify({
            type: 'error',
            id: msg.id,
            message: err.message || String(err),
          }));
        }
      });

      ws.send(JSON.stringify({
        type: 'hello',
        app: 'EptimLink',
        version: require('../package.json').version,
        protocol: PROTOCOL_VERSION,
      }));
    });
  });
}

async function handleMessage(msg, ws) {
  switch (msg.type) {
    case 'ping':
      return ws.send(JSON.stringify({ type: 'pong', id: msg.id }));

    case 'list_ports': {
      const ports = await listPorts();
      return ws.send(JSON.stringify({
        type: 'ports',
        id: msg.id,
        ports,
      }));
    }

    case 'upload': {
      if (!msg.code || typeof msg.code !== 'string') {
        throw new Error('code is required');
      }
      if (!msg.port || typeof msg.port !== 'string') {
        throw new Error('port is required');
      }
      if (msg.code.length > 400_000) {
        throw new Error('code too large');
      }

      await compileAndUpload({
        code: msg.code,
        port: msg.port,
        fqbn: msg.fqbn || 'arduino:avr:uno',
        onProgress: (percent, statusText) => {
          ws.send(JSON.stringify({
            type: 'progress',
            id: msg.id,
            percent,
            status: statusText,
          }));
        },
      });

      return ws.send(JSON.stringify({
        type: 'done',
        id: msg.id,
      }));
    }

    default:
      throw new Error(`Unknown message type: ${msg.type}`);
  }
}

async function stopServer() {
  if (!wss) return;
  return new Promise(resolve => {
    wss.close(() => {
      status = { running: false, port: null, connections: 0 };
      resolve();
    });
  });
}

function getStatus() {
  return status;
}

module.exports = { startServer, stopServer, getStatus };
