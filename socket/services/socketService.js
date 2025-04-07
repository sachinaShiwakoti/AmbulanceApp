// Socket connection maps
const driverSockets = new Map();
const patientSockets = new Map();
const adminSockets = new Set();
const ambulanceLocations = new Map();
const activeTripRequests = new Map();
const activeTrips = new Map();
const tripRequestLocationIntervals = new Map();

// Socket.io instance
let io = null;

// Set the io instance
const setIo = (ioInstance) => {
    io = ioInstance;
};

// Get the io instance
const getIo = () => {
    return io;
};

// Socket connection management
const addDriverSocket = (driverId, socketId) => {
    driverSockets.set(driverId, socketId);
};

const removeDriverSocket = (driverId) => {
    driverSockets.delete(driverId);
};

const addPatientSocket = (patientId, socketId) => {
    patientSockets.set(patientId, socketId);
};

const removePatientSocket = (patientId) => {
    patientSockets.delete(patientId);
};

const addAdminSocket = (socketId) => {
    adminSockets.add(socketId);
};

const removeAdminSocket = (socketId) => {
    adminSockets.delete(socketId);
};

// Ambulance location management
const updateAmbulanceLocation = (driverId, locationData) => {
    ambulanceLocations.set(driverId, {
        ...locationData,
        timestamp: new Date().toISOString()
    });
};

const getAmbulanceLocation = (driverId) => {
    return ambulanceLocations.get(driverId);
};

const removeAmbulanceLocation = (driverId) => {
    ambulanceLocations.delete(driverId);
};

// Trip request management
const addActiveTripRequest = (driverId, requestData) => {
    activeTripRequests.set(driverId, requestData);
};

const getActiveTripRequest = (driverId) => {
    return activeTripRequests.get(driverId);
};

const removeActiveTripRequest = (driverId) => {
    activeTripRequests.delete(driverId);
};

// Active trip management
const addActiveTrip = (driverId, tripData) => {
    activeTrips.set(driverId, tripData);
};

const getActiveTrip = (driverId) => {
    return activeTrips.get(driverId);
};

const removeActiveTrip = (driverId) => {
    activeTrips.delete(driverId);
};

// Get all active admin sockets
const getAdminSockets = () => {
    return Array.from(adminSockets);
};

// Get driver socket ID
const getDriverSocketId = (driverId) => {
    console.log("Driver Sockets:",driverSockets);
    return driverSockets.get(driverId);
};

// Get patient socket ID
const getPatientSocketId = (patientId) => {
    return patientSockets.get(patientId);
};

// Add method to emit to all drivers
const emitToAllDrivers = (event, data) => {
    if (!io) {
        console.error("Socket.io not initialized!");
        return;
    }
    
    // Get all driver socket IDs
    const driverSocketIds = Array.from(driverSockets.values());
    
    // Emit to each driver
    driverSocketIds.forEach(socketId => {
        io.to(socketId).emit(event, data);
    });
};

// Get patient ID by socket ID
const getPatientIdBySocketId = (socketId) => {
    for (const [patientId, id] of patientSockets.entries()) {
        if (id === socketId) {
            return patientId;
        }
    }
    return null;
};

// Get driver ID by socket ID
const getDriverIdBySocketId = (socketId) => {
    for (const [driverId, id] of driverSockets.entries()) {
        if (id === socketId) {
            return driverId;
        }
    }
    return null;
};

// Trip request location interval management
const setTripRequestLocationInterval = (requestId, interval) => {
    tripRequestLocationIntervals.set(requestId, interval);
};

const getTripRequestLocationInterval = (requestId) => {
    return tripRequestLocationIntervals.get(requestId);
};




module.exports = {
    addDriverSocket,
    removeDriverSocket,
    addPatientSocket,
    removePatientSocket,
    addAdminSocket,
    removeAdminSocket,
    updateAmbulanceLocation,
    getAmbulanceLocation,
    removeAmbulanceLocation,
    addActiveTripRequest,
    getActiveTripRequest,
    removeActiveTripRequest,
    addActiveTrip,
    getActiveTrip,
    removeActiveTrip,
    getAdminSockets,
    getDriverSocketId,
    getPatientSocketId,
    setIo,
    getIo,
    emitToAllDrivers,
    getPatientIdBySocketId,
    getDriverIdBySocketId,
    getTripRequestLocationInterval,
    setTripRequestLocationInterval
}; 