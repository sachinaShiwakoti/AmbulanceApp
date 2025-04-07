const driverHandler = require('./handlers/driverHandler');
const patientHandler = require('./handlers/patientHandler');
const adminHandler = require('./handlers/adminHandler');
const socketService = require('./services/socketService');

const setupSocketHandlers = (io) => {
    // Initialize socket service with io instance
    socketService.setIo(io);
    
    io.on('connection', (socket) => {
        console.log('New client connected:', socket.id);

        // Driver events
        socket.on('driver_login', (data) => driverHandler.handleDriverLogin(socket, data));
        socket.on('driver_location_update', (data) => driverHandler.handleDriverLocationUpdate(socket, data));
        socket.on('accept_trip', (data) => driverHandler.handleAcceptTrip(socket, data));
        socket.on('start_trip', (data) => driverHandler.handleStartTrip(socket, data));
        socket.on('complete_trip', (data) => driverHandler.handleCompleteTrip(socket, data));
        socket.on("reject_trip", (data) => {
            driverHandler.handleRejectTrip(socket, data);
        });

        // Patient events
        socket.on('request_ambulance', (data) => patientHandler.handleRequestAmbulance(socket, data));
        socket.on('patient_reconnect', (data) => patientHandler.handlePatientReconnect(socket, data));
        socket.on('cancel_trip', (data) => patientHandler.handleCancelTrip(socket, data));

        // Admin events
        socket.on('admin_dashboard_connect', () => adminHandler.handleAdminDashboardConnect(socket));

        socket.on('disconnect', () => {
            // Check if the disconnected socket is a driver
            const driverId = socketService.getDriverIdBySocketId(socket.id);
            if (driverId) {
                // Handle driver disconnect
                driverHandler.handleDriverDisconnect(socket);
            } else {
                // Check if the disconnected socket is a patient
                const patientId = socketService.getPatientIdBySocketId(socket.id);
                if (patientId) {
                    // Emit patient_disconnect event to the patient's socket
                    socket.emit('patient_disconnect');
                    patientHandler.handlePatientDisconnect(patientId);
                }
            }
        });
    });

    // Start admin location updates
    adminHandler.startAdminLocationUpdates(io);
};

module.exports = {
    setupSocketHandlers
}; 