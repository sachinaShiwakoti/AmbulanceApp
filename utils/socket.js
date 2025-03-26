const socketIo = require('socket.io');

// Store the socket.io instance
let io;

const initializeSocket = (server) => {
    io = socketIo(server, {
        cors: {
            origin: '*', // Adjust if needed
            methods: ['GET', 'POST'],
            allowedHeaders: ['Content-Type'],
            credentials: true,
        },
    });
};

const getIo = () => {
    if (!io) {
        throw new Error('Socket.io not initialized!');
    }
    return io;
};

module.exports = { initializeSocket, getIo };
