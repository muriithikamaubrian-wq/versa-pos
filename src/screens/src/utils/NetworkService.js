import TcpSocket from 'react-native-tcp-socket';

class NetworkService {
    constructor() {
        this.server = null;
        this.client = null;
        this.onDataReceived = null;
        this.clients = new Map(); // ip -> socket
    }

    // ---- HOST METHODS ----
    startServer(port = 8080, onClientConnected, onDataReceived, onClientDisconnected) {
        this.onDataReceived = onDataReceived;

        this.server = TcpSocket.createServer((socket) => {
            const ip = socket.remoteAddress;
            console.log('Client connected!', ip);
            this.clients.set(ip, socket);
            onClientConnected(ip);

            socket.on('data', (data) => {
                try {
                    const message = JSON.parse(data.toString());
                    if (this.onDataReceived) this.onDataReceived(message, ip);
                } catch (e) {
                    console.log('Bad payload from', ip, e);
                }
            });

            socket.on('error', (error) => {
                console.log('Socket error:', ip, error);
            });

            socket.on('close', () => {
                console.log('Client disconnected', ip);
                this.clients.delete(ip);
                if (onClientDisconnected) onClientDisconnected(ip);
            });
        });

        this.server.listen({ port, host: '0.0.0.0' }, () => {
            console.log(`Server started on port ${port}`);
        });

        this.server.on('error', (error) => {
            console.log('Server error:', error);
        });
    }

    // Send to everyone
    broadcast(data) {
        const payload = JSON.stringify(data);
        this.clients.forEach((socket) => socket.write(payload));
    }

    // Send to a specific client
    sendToClient(ip, data) {
        const socket = this.clients.get(ip);
        if (socket) socket.write(JSON.stringify(data));
    }

    stopServer() {
        if (this.server) {
            this.clients.forEach((socket) => socket.destroy());
            this.clients.clear();
            this.server.close();
            this.server = null;
            console.log('Server stopped');
        }
    }

    // ---- CLIENT METHODS ---- (unchanged from your version)
    connectToHost(ip, port = 8080, onDataReceived, onConnected, onError) {
        this.onDataReceived = onDataReceived;

        this.client = TcpSocket.createConnection({ port, host: ip }, () => {
            console.log('Connected to host!');
            onConnected();
        });

        this.client.on('data', (data) => {
            const message = JSON.parse(data.toString());
            if (this.onDataReceived) this.onDataReceived(message);
        });

        this.client.on('error', (error) => {
            console.log('Client connection error:', error);
            onError(error);
        });

        this.client.on('close', () => {
            console.log('Disconnected from host');
        });
    }

    sendDataToHost(data) {
        if (this.client) this.client.write(JSON.stringify(data));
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