import TcpSocket from 'react-native-tcp-socket';

class NetworkService {
    constructor() {
        this.server = null;
        this.client = null;
        this.onDataReceived = null;
        this.connectedIp = null;
    }

    // ---- HOST METHODS ----
    startServer(port = 8080, onClientConnected, onDataReceived) {
        this.onDataReceived = onDataReceived;

        // Create the server instance first
        this.server = TcpSocket.createServer((socket) => {
            console.log('Client connected!', socket.remoteAddress);
            this.connectedIp = socket.remoteAddress;
            onClientConnected(socket.remoteAddress);

            socket.on('data', (data) => {
                const message = JSON.parse(data.toString());
                if (this.onDataReceived) this.onDataReceived(message);
            });

            socket.on('error', (error) => {
                console.log('Socket error:', error);
            });

            socket.on('close', () => {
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
    stopServer() {
        if (this.server) {
            this.server.close();
            this.server = null;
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
        if (this.client) {
            const payload = JSON.stringify(data);
            this.client.write(payload);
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