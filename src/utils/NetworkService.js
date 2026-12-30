import TcpSocket from 'react-native-tcp-socket';

// Wire protocol: every message is ONE LINE of JSON terminated with "\n".
// TCP is a byte stream — without framing, a JSON message can arrive split
// across chunks (or two messages glued together) and a bare JSON.parse
// would throw. Buffering by newline makes parsing robust.

function makeDecoder(onMessage) {
  let buffer = '';
  return (chunk) => {
    buffer += chunk.toString();
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      try {
        onMessage(JSON.parse(line));
      } catch (e) {
        console.log('Versa: dropped malformed message:', line);
      }
    }
  };
}

function encode(data) {
  return JSON.stringify(data) + '\n';
}

class NetworkService {
    constructor() {
        this.server = null;
        this.client = null;
        this.sockets = [];      // connected client sockets (host side)
        this.onDataReceived = null;
        this.connectedIp = null;
    }

    // ---- HOST METHODS ----
    startServer(port = 8080, onClientConnected, onDataReceived) {
        this.onDataReceived = onDataReceived;
        this.sockets = [];

        // Create the server instance first
        this.server = TcpSocket.createServer((socket) => {
            console.log('Client connected!', socket.remoteAddress);
            this.sockets.push(socket);
            this.connectedIp = socket.remoteAddress;
            onClientConnected(socket.remoteAddress);

            socket.on('data', makeDecoder((message) => {
                if (this.onDataReceived) this.onDataReceived(message, socket);
            }));

            socket.on('error', (error) => {
                console.log('Socket error:', error);
            });

            socket.on('close', () => {
                this.sockets = this.sockets.filter((s) => s !== socket);
                console.log('Client disconnected');
            });
        });

        // Now call listen on the server instance
        this.server.listen({ port: port, host: '0.0.0.0' }, () => {
            console.log(`Server started on port ${port}`);
        });

        this.server.on('error', (error) => {
            console.log('Server error:', error);
        });
    }

    // Host → every connected terminal (inventory updates, price changes…)
    broadcast(data) {
        const payload = encode(data);
        this.sockets.forEach((s) => {
            try { s.write(payload); } catch (e) { /* socket died mid-write */ }
        });
    }

    stopServer() {
        if (this.server) {
            this.server.close();
            this.server = null;
            this.sockets = [];
            this.connectedIp = null;
            console.log('Server stopped');
        }
    }

    // ---- CLIENT METHODS ----
    connectToHost(ip, port = 8080, onDataReceived, onConnected, onError) {
        this.onDataReceived = onDataReceived;

        this.client = TcpSocket.createConnection({
            port: port,
            host: ip,
        }, () => {
            console.log('Connected to host!');
            onConnected();
        });

        this.client.on('data', makeDecoder((message) => {
            if (this.onDataReceived) this.onDataReceived(message);
        }));

        this.client.on('error', (error) => {
            console.log('Client connection error:', error);
            onError(error);
        });

        this.client.on('close', () => {
            console.log('Disconnected from host');
        });
    }

    // Client → host (e.g. a completed sale to record on the main till)
    sendDataToHost(data) {
        if (this.client) {
            this.client.write(encode(data));
        }
    }

    disconnectFromHost() {
        if (this.client) {
            this.client.destroy();
            this.client = null;
            console.log('Disconnected from host');
        }
    }
}

export default new NetworkService();
