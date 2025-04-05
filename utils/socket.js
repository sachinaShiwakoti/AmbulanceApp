const socketIo = require('socket.io');

// Store the socket.io instance
let io = null;

const initializeSocket = (server) => {
    if (!server) {
        throw new Error('Server instance is required to initialize Socket.io');
    }

    if (io) {
        console.warn('Socket.io already initialized!');
        return io;
    }

    try {
        io = socketIo(server, {
            cors: {
                origin: ['http://localhost:5173', 'http://localhost:5174'], // Add your frontend URLs
                methods: ['GET', 'POST'],
                allowedHeaders: ['Content-Type', 'Authorization'],
                credentials: true,
            },
            pingTimeout: 60000, // Increase ping timeout
            pingInterval: 25000, // Increase ping interval
            connectTimeout: 45000, // Increase connection timeout
            maxHttpBufferSize: 1e8, // Increase buffer size for large payloads
            transports: ['websocket', 'polling'], // Prefer WebSocket, fallback to polling
            allowEIO3: true,
            path: '/socket.io/',
            serveClient: false,
        });

        // Add connection error handling
        io.on('connect_error', (error) => {
            console.error('Socket.io connection error:', error);
        });

        // Add disconnection handling
        io.on('disconnect', (reason) => {
            console.log('Socket.io disconnected:', reason);
        });

        // Add error handling
        io.on('error', (error) => {
            console.error('Socket.io error:', error);
        });

        return io;
    } catch (error) {
        console.error('Failed to initialize Socket.io:', error);
        throw error;
    }
};

const getIo = () => {
    if (!io) {
        throw new Error('Socket.io not initialized! Call initializeSocket(server) first.');
    }
    return io;
};

module.exports = { initializeSocket, getIo };
