const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');
const http = require('http');
const { Server } = require('socket.io');

// Models and Database
const sequelize = require('./utils/database');
// const fileUploadRoutes = require('./routes/file-upload');

const errorHandler = require('./middleware/errorHandler');

const multer = require('multer');
const path = require('path');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/user');

const ambulanceRoutes = require('./routes/ambulance');
const tripRoutes = require('./routes/trip');
const hospitalRoutes = require('./routes/hospital');
const dashboardRoutes = require('./routes/dashboard');
const familyRoutes = require('./routes/family');    
const patientRoutes = require('./routes/patient');
const driverRoutes = require('./routes/driver');

// Socket setup
const { initializeSocket, getIo } = require('./utils/socket');

// Import models from db object
const db = require('./models');
const User = db.User;
const Ambulance = db.Ambulance;
const AmbulanceRequest = db.AmbulanceRequest;
const Hospital = db.Hospital;
const Driver = db.Driver;
const Patient = db.Patient;
const HospitalStaff = db.HospitalStaff;
const Trip = db.Trip;

const { where, Op } = require('sequelize');
const ambulanceService = require('./services/ambulanceService');
const tripService = require('./services/tripService');
const userSerivce = require('./services/userService');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// CORS configuration
const cors = require('cors');
app.use(cors({
    origin: 'http://localhost:5173', // Your frontend URL
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    exposedHeaders: ['Content-Range', 'X-Content-Range']
}));

// Initialize Socket.io
const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST"]
    }
});

// Initialize socket maps
const driverSockets = new Map();
const patientSockets = new Map();
const adminSockets = new Set();
const ambulanceLocations = new Map();
const activeTripRequests = new Map();
const activeTrips = new Map();

// Add cleanup function for inactive drivers
const cleanupInactiveDrivers = async () => {
    const inactiveTimeout = 5 * 60 * 1000; // 5 minutes
    const now = Date.now();
    
    for (const [driverId, location] of ambulanceLocations.entries()) {
        if (now - new Date(location.timestamp).getTime() > inactiveTimeout) {
            await Ambulance.update(
                { availability_status: 'Offline' },
                { where: { driver_id: driverId } }
            );
            ambulanceLocations.delete(driverId);
            driverSockets.delete(driverId);
        }
    }
};

// Run cleanup every 5 minutes
setInterval(cleanupInactiveDrivers, 5 * 60 * 1000);

// Handle socket connections
io.on('connection', (socket) => {
    console.log('New user connected:', socket.id);

    // When a driver logs in, associate them with a specific socket ID
    socket.on('driver_login', async (driver_id) => {
        try {
            // Check if driver exists and is valid
            const driver = await userSerivce.getUser(driver_id);
            if (!driver) {
                socket.emit('login_error', { message: 'Invalid driver ID' });
                return;
            }

            // Store socket ID and update driver status
            driverSockets.set(driver_id, socket.id);
            await Ambulance.update(
                { availability_status: 'Available' },
                { where: { driver_id } }
            );
            
            console.log(`Driver ${driver_id} logged in and connected with socket ${socket.id}`);
            
            // Check for the latest accepted request for this driver
            const activeRequest = await AmbulanceRequest.findOne({
                where: {
                    driver_id: driver_id,
                    status: {
                        [Op.in]: ['Accepted'],
                    }
                },
                order: [['createdAt', 'DESC']], // Get the latest request
                include: [{
                    model: User,
                    as: 'patient',
                    attributes: ['id', 'name', 'phoneNumber']
                }]
            });
            if (activeRequest) {
                console.log('Found active request for driver:', activeRequest.id);
                
                // Check if there's an active trip
                const activeTrip = await Trip.findOne({
                    where: {
                        request_id: activeRequest.id,
                        status: {
                            [Op.in]: ['Accepted', 'En Route', 'Completed', 'Picked Up'],
                            [Op.notIn]: ['Cancelled']
                        }
                    },
                    include: [{
                        model: AmbulanceRequest,
                        include: [{
                            model: Hospital,
                            attributes: ['id', 'name', 'lat_lng', 'phone']
                        }]
                    }]
                });

                // Create request details with pickup location
                const requestDetails = {
                    id: activeRequest.id,
                    patient_id: activeRequest.patient_id,
                    patientName: activeRequest.patient.name,
                    patientPhoneNumber: activeRequest.patient.phoneNumber,
                    pickup_location_lat: activeRequest.pickup_location_lat,
                    pickup_location_long: activeRequest.pickup_location_long,
                    pickup_location: `${activeRequest.pickup_location_lat}, ${activeRequest.pickup_location_long}`
                };

                // Add to active trip requests
                activeTripRequests.set(driver_id, {
                    patientId: activeRequest.patient_id,
                    patientSocketId: null,
                    requestDetails: requestDetails
                });

                // If there's an active trip, add it to activeTrips
                if (activeTrip) {
                    // Only proceed if trip is En Route or Picked Up
                    if (activeTrip.status === 'En Route' || activeTrip.status === 'Picked Up') {
                        activeTrips.set(driver_id, {
                            tripId: activeTrip.id,
                            patientSocketId: null, // Will be updated when patient connects
                            requestId: activeRequest.id,
                            status: activeTrip.status
                        });

                        // Get hospital details from the trip
                        const hospital = activeTrip.ambulance_request.hospital;
                        const [hospitalLat, hospitalLong] = hospital.lat_lng.split(',').map(coord => parseFloat(coord.trim()));

                        socket.emit("trip_status", {
                            status: "en_route",
                            message: "You are currently on a trip",
                            requestDetails: requestDetails,
                            tripId: activeTrip.id,
                            tripStatus: activeTrip.status,
                            end_location: {
                                lat: hospitalLat,
                                lng: hospitalLong
                            },
                            hospital_details: {
                                name: hospital.name,
                                phone: hospital.phone
                            }
                        });
                        }
                   
                } else {
                    // No active trip found
                    console.log('No active trip found for driver');
                    socket.emit("request_status", {
                        status: "null",
                        message: "No active trip found",
                        requestDetails: requestDetails
                    });
                }
            } else {

                console.log('No active requests found for driver');
                socket.emit("login_success", {
                    message: "Successfully logged in as driver",
                    driver_id: driver_id
                });
            }
        } catch (error) {
            console.error('Error in driver_login:', error);
            socket.emit('login_error', { message: 'Internal server error' });
        }
    });

    // Handle driver location updates with debouncing
    let locationUpdateTimeout;
    socket.on("driver_location_update", async (data) => {
        try {
            const { driver_id, latitude, longitude } = data;
            console.log("Received driver location update:", data);
            
            if (!driver_id || !latitude || !longitude) {
                console.log("⚠️ Invalid location data received");
                return;
            }

            // Clear previous timeout
            if (locationUpdateTimeout) {
                clearTimeout(locationUpdateTimeout);
            }

            // Debounce location updates (500ms)
            locationUpdateTimeout = setTimeout(async () => {
                try {
                    // Update location in database
                    await ambulanceService.setAmbulanceLocation(driver_id, latitude, longitude);
                    
                    // Get driver details
                    const driver = await userSerivce.getUser(driver_id);
                    const ambulance = await Ambulance.findOne({ where: { driver_id } });
                    
                    // Store location in memory with timestamp
                    ambulanceLocations.set(driver_id, { 
                        latitude, 
                        longitude,
                        timestamp: new Date().toISOString(),
                        driver_name: driver.name,
                        vehicle_number: ambulance?.vehicle_number || 'N/A',
                        availability_status: ambulance?.availability_status || 'Unknown'
                    });

                    // Broadcast location to relevant clients
                    const activeTrip = activeTrips.get(driver_id);
                    console.log("Active trip:", activeTrip);
                    if (activeTrip && activeTrip.patientSocketId) {
                        // Get hospital details from the trip
                        const trip = await Trip.findOne({
                            where: { id: activeTrip.tripId },
                            include: [{
                                model: AmbulanceRequest,
                                include: [{
                                    model: Hospital,
                                    attributes: ['id', 'name', 'lat_lng', 'phone']
                                }]
                            }]
                        });

                        if (trip) {
                            const hospital = trip.ambulance_request.hospital;
                            const [hospitalLat, hospitalLong] = hospital.lat_lng.split(',').map(coord => parseFloat(coord.trim()));

                            console.log("Emitting location update to patient:", activeTrip.patientSocketId);
                            io.to(activeTrip.patientSocketId).emit("driver_location_update", {
                                request_id: activeTrip.requestId,
                                latitude: latitude,
                                longitude: longitude,
                                end_location: {
                                    lat: hospitalLat,
                                    lng: hospitalLong
                                },
                                hospital_details: {
                                    name: hospital.name,
                                    phone: hospital.phone
                                }
                            });
                        }
                    }
                } catch (error) {
                    console.error('Error updating driver location:', error);
                }
            }, 500);
        } catch (error) {
            console.error('Error in driver_location_update:', error);
        }
    });

    // Handle socket disconnection
    socket.on('disconnect', async () => {
        try {
            // Find and cleanup driver data
            for (const [driverId, socketId] of driverSockets.entries()) {
                if (socketId === socket.id) {
                    driverSockets.delete(driverId);
                    await Ambulance.update(
                        { availability_status: 'Offline' },
                        { where: { driver_id: driverId } }
                    );
                    break;
                }
            }
        } catch (error) {
            console.error('Error handling socket disconnect:', error);
        }
    });

    // Handle start trip event
    socket.on('start_trip', async ({ request_id }) => {
        try {
            console.log('Starting trip for request:', request_id);
            
            // Find the trip associated with this request
            const trip = await Trip.findOne({
                where: { request_id },
                include: [{
                    model: AmbulanceRequest,
                    include: [{
                        model: Hospital,
                        attributes: ['id', 'name', 'lat_lng', 'phone']
                    }]
                }]
            });

            if (!trip) {
                console.log('Trip not found for request:', request_id);
                return;
            }

            // Find the patient socket ID from activeTripRequests
            const tripRequest = Array.from(activeTripRequests.entries()).find(
                ([_, request]) => request.requestDetails.id === request_id
            );

            if (!tripRequest) {
                console.log('No active trip request found for:', request_id);
                return;
            }

            const [driverId, request] = tripRequest;
            const { patientSocketId } = request;
            const driverSocketId = driverSockets.get(driverId);

            // Get hospital details from the request
            const hospital = trip.ambulance_request.hospital;
            const [hospitalLat, hospitalLong] = hospital.lat_lng.split(',').map(coord => parseFloat(coord.trim()));

            // Emit trip end location to both patient and driver
            const endLocation = {
                hospital_id: hospital.id,
                hospital_name: hospital.name,
                hospital_phone: hospital.phone,
                end_lat: hospitalLat,
                end_long: hospitalLong
            };

            console.log('Emitting trip end location:', endLocation);
            
            // Emit to patient
            io.to(patientSocketId).emit('trip_end_location', endLocation);
            
            // Emit to driver
            io.to(driverSocketId).emit('trip_end_location', endLocation);

            // Update trip status to "Picked Up"
            await trip.update({ status: "Picked Up" });
            console.log('Updated trip status to Picked Up');

        } catch (error) {
            console.error('Error in start_trip:', error);
        }
    });

    // Handle complete trip event
    socket.on('complete_trip', async ({ request_id }) => {
        try {
            console.log('Completing trip for request:', request_id);
            
            // Find the trip associated with this request
            const trip = await Trip.findOne({
                where: { request_id },
                include: [{
                    model: AmbulanceRequest,
                    include: [{
                        model: Hospital,
                        attributes: ['id', 'name', 'lat_lng', 'phone']
                    }]
                }]
            });

            if (!trip) {
                console.log('Trip not found for request:', request_id);
                return;
            }

            // Find the patient socket ID from activeTripRequests
            const tripRequest = Array.from(activeTripRequests.entries()).find(
                ([_, request]) => request.requestDetails.id === request_id
            );

            if (!tripRequest) {
                console.log('No active trip request found for:', request_id);
                return;
            }

            const [driverId, request] = tripRequest;
            const { patientSocketId } = request;
            const driverSocketId = driverSockets.get(driverId);

            // Update trip status to "Completed" in the database
            await trip.update({ 
                status: "Completed",
                end_time: new Date(),
                completed_at: new Date()
            });

            // Update ambulance request status
            await AmbulanceRequest.update(
                { status: 'completed' },
                { where: { id: request_id } }
            );

            // Update ambulance status to Available
            await Ambulance.update(
                { availability_status: 'Available' },
                { where: { driver_id: driverId } }
            );

            // Clear the location update interval
            if (request.locationInterval) {
                clearInterval(request.locationInterval);
            }

            // Remove from active trips
            activeTripRequests.delete(driverId);

            // Emit trip completion to both patient and driver
            const completionMessage = {
                message: "Trip completed successfully",
                trip_id: trip.id,
                end_time: new Date()
            };

            console.log('Emitting trip completion:', completionMessage);
            
            // Emit to patient
            io.to(patientSocketId).emit('trip_completed', completionMessage);
            
            // Emit to driver
            io.to(driverSocketId).emit('trip_completed', completionMessage);

        } catch (error) {
            console.error('Error in complete_trip:', error);
            socket.emit('trip_response', {
                status: 'error',
                message: 'An error occurred while completing the trip.'
            });
        }
    });

    socket.on("admin_dashboard_connect", async () => {
        adminSockets.add(socket.id);
        console.log(`Admin connected: ${socket.id}`);
        console.log("Current admin sockets:", Array.from(adminSockets));
        
        // Fetch all driver details for initial state
        try {
            const drivers = await User.findAll({ 
                where: { role: 'driver' },
                include: [{
                    model: Ambulance,
                    as: 'assignedAmbulance',
                    attributes: ['vehicle_number', 'availability_status']
                }]
            });
            
            // Update ambulanceLocations with driver details
            for (const driver of drivers) {
                const ambulance = driver.assignedAmbulance;
                if (ambulanceLocations[driver.id]) {
                    ambulanceLocations[driver.id] = {
                        ...ambulanceLocations[driver.id],
                        driver_name: driver.name,
                        vehicle_number: ambulance?.vehicle_number || 'N/A',
                        availability_status: ambulance?.availability_status || 'Unknown'
                    };
                }
            }
            
            // Send current locations immediately when admin connects
            io.to(socket.id).emit("ambulance_locations", ambulanceLocations);
        } catch (error) {
            console.error("Error fetching driver details for admin:", error);
        }
    });

    // Update admin dashboard every 15 seconds
    setInterval(async () => {
        console.log("Sending periodic location update to admins");
        
        try {
            // Update driver details before sending
            const drivers = await User.findAll({ 
                where: { role: 'driver' },
                include: [{
                    model: Ambulance,
                    as: 'assignedAmbulance',
                    attributes: ['vehicle_number', 'availability_status']
                }]
            });
            
            // Update ambulanceLocations with all driver details
            for (const driver of drivers) {
                const ambulance = driver.assignedAmbulance;
                ambulanceLocations[driver.id] = {
                    ...ambulanceLocations[driver.id] || {},
                    driver_name: driver.name,
                    vehicle_number: ambulance?.vehicle_number || 'N/A',
                    availability_status: ambulance?.availability_status || 'Unknown',
                    timestamp: ambulanceLocations[driver.id]?.timestamp || new Date().toISOString()
                };
            }
            
            console.log("Current ambulance locations:", ambulanceLocations);
            console.log("Active admin sockets:", Array.from(adminSockets));
            
            // Send to all admin sockets
            adminSockets.forEach((adminSocket) => {
                console.log("Sending periodic update to admin:", adminSocket);
                io.to(adminSocket).emit("ambulance_locations", ambulanceLocations);
            });
        } catch (error) {
            console.error("Error updating driver details for periodic update:", error);
        }
    }, 15000);

    socket.on("request_ambulance", async (data) => {
        try {
            console.log("=== Driver Request Flow ===");
            console.log("Request Data:", data);

            if (!data.patient_id || !data.pickup_location_lat || !data.pickup_location_long) {
                console.error("Missing required data:", data);
                socket.emit("ambulance_response", {
                    status: "error",
                    message: "Missing required information. Please try again.",
                });
                return;
            }

            // Check for existing active request for this patient
            const existingRequest = await AmbulanceRequest.findOne({
                where: {
                    patient_id: data.patient_id,
                    status: {
                        [Op.in]: ['Pending', 'Accepted']
                    }
                },
                order: [['createdAt', 'DESC']] // Get the latest request
            });

            if (existingRequest) {
                console.log("Patient already has an active request:", existingRequest.id);
                
                // First check if there's an active trip
                const activeTrip = await Trip.findOne({
                    where: {
                        request_id: existingRequest.id,
                        status: {
                            [Op.in]: ['Accepted', 'En Route', 'Completed']
                        }
                    }
                });

                if (activeTrip) {
                    // Trip exists, so driver is guaranteed to be assigned
                    console.log("Active trip found:", activeTrip);
                    const driver = await userSerivce.getUser(activeTrip.driver_id);
                    const ambulance = await Ambulance.findOne({ where: { driver_id: activeTrip.driver_id } });
                    const hospital = await Hospital.findByPk(activeTrip.hospital_id);
                    
                    // Emit trip data to patient with request_id
                    socket.emit("existing_request", {
                        status: "success",
                        requestId: existingRequest.id,
                        trip: {
                            id: activeTrip.id,
                            status: activeTrip.status,
                            driver_name: driver.name,
                            driver_phone: driver.phone_number,
                            vehicle_number: ambulance.vehicle_number,
                            driver_lat: driver.latitude,
                            driver_long: driver.longitude,
                            end_lat: hospital.latitude,
                            end_long: hospital.longitude,
                            hospital_name: hospital.name,
                            hospital_phone: hospital.phone_number
                        }
                    });
                } else {
                    // No active trip, check if request has a driver assigned
                    const driver = await userSerivce.getUser(existingRequest.driver_id);
                    const ambulance = await Ambulance.findOne({ where: { driver_id: existingRequest.driver_id } });
                    
                    if (driver && ambulance) {
                        // Driver is assigned to the request
                        socket.emit("existing_request", {
                            status: "success",
                        requestId: existingRequest.id,
                        driverDetails: {
                            name: driver.name,
                                phoneNumber: driver.phone_number,
                                vehicleNumber: ambulance.vehicle_number,
                                latitude: driver.latitude,
                                longitude: driver.longitude
                        }
                    });
                } else {
                        // Request exists but no driver assigned yet
                    socket.emit("existing_request", {
                            status: "success",
                            requestId: existingRequest.id,
                            message: "Your request is being processed"
                        });
                    }
                }
            } else {
                // No active request found
                socket.emit("existing_request", {
                    status: "error",
                    message: "No active request found"
                });
            }
        } catch (error) {
            console.error("Error in request_ambulance:", error);
            socket.emit("ambulance_response", {
                status: "error",
                message: "An error occurred. Please try again.",
            });
        }
    });

    // ✅ Handle Driver Accepting Trip
    socket.on("accept_trip", async ({ requestId, driverId }) => {
        console.log(`✅ Driver ${driverId} accepted the trip.`);

        if (activeTrips[driverId]) {
            console.log("⚠️ Driver already has an active trip.");
            return;
        }

        const ambulance = await Ambulance.findOne({ where: { driver_id: driverId } });
        const driver = await userSerivce.getUser(driverId);

        if (!ambulance) {
            console.log("⚠️ Ambulance not found for this driver.", driverId);
            return;
        }

        // Find the request in activeTripRequests using requestId
        const tripRequest = Array.from(activeTripRequests.entries()).find(
            ([_, request]) => request.requestDetails.id === requestId
        );

        if (!tripRequest) {
            console.log("⚠️ No active trip request found for:", requestId);
            return;
        }

        const [_, request] = tripRequest;
        const { patientSocketId, tripDetails, requestDetails } = request;

        try {
            // Update trip status to "Accepted" in the database
            const trip = await tripService.acceptRequest({
                request_id: requestDetails.id,
                driver_id: driverId,
                ambulance_id: ambulance.id
            });

            // Emit trip acceptance to the specific patient's socket using getIo()
            const tripAcceptedData = {
                driverId,
                name: driver.name,
                phoneNumber: driver.phoneNumber,
                vehicleNumber: ambulance.vehicle_number,
                message: "Your ambulance is on the way!",
            };

            console.log("Debug - Attempting to emit trip_accepted to socket:", patientSocketId);
            console.log("Debug - Trip accepted data:", tripAcceptedData);

            // Use getIo().to() consistently for both patient and driver
            io.to(patientSocketId).emit("trip_accepted", tripAcceptedData);
            io.to(driverSockets.get(driverId)).emit("trip_accepted", {
                ...tripAcceptedData,
                message: "Trip accepted successfully"
            });

            console.log("Debug - Event emitted successfully");

            // Start sending live location updates every 5 seconds
            const locationInterval = setInterval(async () => {
                // Fetch driver's live location from the database or GPS API
                const driverLocation = await ambulanceService.getAmbulanceLocation(ambulance.id);

                if (!driverLocation) {
                    console.log(`⚠️ No location found for Driver ID: ${driverId}`);
                    return;
                }

                console.log(`📍 Sending location update to Patient: ${JSON.stringify(driverLocation)}`);

                io.to(patientSocketId).emit("driver_location_update", driverLocation);
            }, 5000); // Send every 5 seconds

            // Store the interval reference so it can be cleared later
            request.locationInterval = locationInterval;

        } catch (error) {
            console.log("⚠️ Error accepting trip:", error);
            socket.emit("trip_response", {
                status: "error",
                message: "An error occurred while accepting the trip.",
            });
        }
    });
    socket.on("cancel_trip", async (data) => {
        try {
            console.log("Trip/Request", data.requestId, "cancelled by", data.cancelledBy);
            
            // Find the trip associated with this request
            const trip = await Trip.findOne({
                where: { request_id: data.requestId }
            });

            if (trip) {
                console.log("Cancelling active trip");
                // Update trip status to "cancelled" (note: using lowercase to match enum)
                await trip.update({ status: "Cancelled" });
                
                // Get the request to notify the patient
                const request = await AmbulanceRequest.findByPk(data.requestId);
                if (request && request.patient_socket_id) {
                    io.to(request.patient_socket_id).emit("trip_cancelled", {
                        type: "trip",
                        message: "Your trip has been cancelled."
                    });
                }
                
                // Clean up active trips
                activeTrips.delete(trip.driver_id);
            } else {
                console.log("Cancelling request only");
                // Update request status to "cancelled" (note: using lowercase to match enum)
                await AmbulanceRequest.update(
                    { status: "cancelled" },
                    { where: { id: data.requestId } }
                );
                
                // Get the request to notify the patient
                const request = await AmbulanceRequest.findByPk(data.requestId);
                if (request && request.patient_socket_id) {
                    io.to(request.patient_socket_id).emit("trip_cancelled", {
                        type: "request",
                        message: "Your request has been cancelled."
                    });
                }
            }
            
            // Clean up active requests
            activeTripRequests.delete(data.requestId);
            
            // If cancelled by driver, update their availability
            if (data.cancelledBy === "driver") {
                const driver = await userSerivce.getUser(trip?.driver_id || data.driverId);
                if (driver) {
                    await driver.update({ availability_status: "Available" });
                }
            }
            
            console.log("Trip/Request cancelled successfully");
        } catch (error) {
            console.error("Error cancelling trip/request:", error);
        }
    });

    // Handle driver disconnect
    socket.on('disconnect', () => {
        for (let driverId in driverSockets) {
            if (driverSockets[driverId] === socket.id) {
                delete driverSockets[driverId];

                Ambulance.update({ availability_status: 'Offline' }, { where: { driver_id: driverId } });
                console.log(`Driver ${driverId} disconnected`);
                break;
            }
        }
    });

    // Add new event handler for patient reconnection
    socket.on("patient_reconnect", async (patient_id) => {
        try {
            console.log("=== Patient Reconnect Flow ===");
            console.log("Patient ID:", patient_id);
            console.log("Socket ID:", socket.id);

            // Store patient socket
            patientSockets.set(patient_id, socket.id);

            // Check for any active request for this patient
            const activeRequest = await AmbulanceRequest.findOne({
                where: {
                    patient_id: patient_id,
                    status: {
                        [Op.in]: ['pending', 'accepted']
                    }
                },
                include: [{
                    model: User,
                    as: 'patient',
                    attributes: ['id', 'name', 'phoneNumber']
                }]
            });

            if (activeRequest) {
                console.log("Found active request for patient:", activeRequest.id);

                // Check if there's an active trip
                const activeTrip = await Trip.findOne({
                    where: {
                        request_id: activeRequest.id,
                        status: {
                            [Op.in]: ['Accepted', 'En Route', 'Completed']
                        }
                    },
                    include: [{
                        model: AmbulanceRequest,
                        include: [{
                            model: Hospital,
                            attributes: ['id', 'name', 'lat_lng', 'phone']
                        }]
                    }]
                });

                if (activeTrip) {
                    // Update activeTrips with patient's socket ID
                    const driverId = activeTrip.ambulance_request.driver_id;
                    activeTrips.set(driverId, {
                        tripId: activeTrip.id,
                        patientSocketId: socket.id,
                        requestId: activeRequest.id,
                        status: activeTrip.status
                    });

                    // Get driver details from the trip
                    const driver = await userSerivce.getUser(driverId);
                    const ambulance = await Ambulance.findOne({ where: { driver_id: driverId } });
                    const hospital = activeTrip.ambulance_request.hospital;
                    const [hospitalLat, hospitalLong] = hospital.lat_lng.split(',').map(coord => parseFloat(coord.trim()));

                    // Emit trip data to patient with request_id
                    socket.emit("existing_request", {
                        status: "success",
                                requestId: activeRequest.id,
                        trip: {
                            id: activeTrip.id,
                            status: activeTrip.status,
                            driver_name: driver.name,
                            driver_phone: driver.phone_number,
                            vehicle_number: ambulance.vehicle_number,
                            driver_lat: driver.latitude,
                            driver_long: driver.longitude,
                            end_lat: hospitalLat,
                            end_long: hospitalLong,
                            hospital_name: hospital.name,
                            hospital_phone: hospital.phone
                        }
                    });
                } else {
                    // No active trip, check if request has a driver assigned
                    const driver = await userSerivce.getUser(activeRequest.driver_id);
                    const ambulance = await Ambulance.findOne({ where: { driver_id: activeRequest.driver_id } });
                    
                    if (driver && ambulance) {
                        // Driver is assigned to the request
                        socket.emit("existing_request", {
                            status: "success",
                                requestId: activeRequest.id,
                                driverDetails: {
                                    name: driver.name,
                                phoneNumber: driver.phone_number,
                                vehicleNumber: ambulance.vehicle_number,
                                latitude: driver.latitude,
                                longitude: driver.longitude
                            }
                        });
                    } else {
                        // Request exists but no driver assigned yet
                        socket.emit("existing_request", {
                            status: "success",
                            requestId: activeRequest.id,
                            message: "Your request is being processed"
                        });
                    }
                }
            }
        } catch (error) {
            console.error("Error in patient_reconnect:", error);
            socket.emit("error", { message: "Internal server error" });
        }
    });

    // Handle retry request
    socket.on("retry_request", async ({ requestId }) => {
        try {
            console.log(`Retrying request: ${requestId}`);
            
            // Find the original request
            const request = await AmbulanceRequest.findOne({
                where: { id: requestId },
                include: [{
                    model: User,
                    as: 'patient',
                    attributes: ['id', 'name', 'phoneNumber']
                }]
            });

            if (!request) {
                console.log("Request not found");
                return;
            }

            // Get available drivers
            const driverIds = Object.keys(driverSockets);
            const availableAmbulances = await ambulanceService.getAvailableAmbulances(driverIds);
            
            // Filter drivers based on availability
            const filteredDriverSockets = Object.fromEntries(
                Object.entries(driverSockets).filter(([driverId]) =>
                    availableAmbulances.some(
                        (ambulance) => ambulance.driver_id === Number(driverId) && ambulance.availability_status === "Available"
                    )
                )
            );

            const availableDriverIds = Object.keys(filteredDriverSockets);

            if (availableDriverIds.length === 0) {
                console.log("❌ No available drivers found.");
                socket.emit("ambulance_response", {
                    status: "error",
                    message: "No available ambulance drivers at the moment.",
                });
                return;
            }

            // Select a driver (you can add nearest distance logic here later)
            const selectedDriverId = availableDriverIds[0];
            const driverSocketId = filteredDriverSockets[selectedDriverId];

            if (!driverSocketId) {
                console.log("⚠️ Driver is offline or socket not found.");
                return;
            }

            // Update active requests
            activeTripRequests.set(selectedDriverId, {
                patientSocketId: socket.id,
                tripDetails: {
                    pickup_location_lat: request.pickup_location_lat,
                    pickup_location_long: request.pickup_location_long,
                    patient_id: request.patient_id
                },
                requestDetails: request
            });

            const requestDetails = {
                id: request.id,
                patientName: request.patient.name,
                patientPhoneNumber: request.patient.phoneNumber,
                patientMedicalHistory: request.patient.patient?.medical_history,
                ...request.dataValues
            };

            // Emit to driver
            io.to(driverSocketId).emit("new_request", { requestDetails });

        } catch (error) {
            console.error("Error retrying request:", error);
            socket.emit("ambulance_response", {
                status: "error",
                message: "Failed to retry the request. Please try again.",
            });
        }
    });
});

app.use(express.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(cookieParser());

const allowedOrigins = ['http://localhost:5174', 'http://localhost:5173'];

app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    next();
});

const fileStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        const documentType = req.body.documentType || 'documents';
        const location = documentType;
        const dirPath = path.join(__dirname, 'uploads', location);

        const fs = require('fs');
        if (!fs.existsSync(dirPath)) {
            fs.mkdirSync(dirPath, { recursive: true });
        }
        cb(null, dirPath);
    },
    filename: (req, file, cb) => {
        const sanitizedFilename = new Date().toISOString().replace(/:/g, '-') + '-' + file.originalname;
        cb(null, sanitizedFilename);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedMimes = ['image/png', 'image/jpg', 'image/jpeg', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(null, false);
    }
};

app.use('/uploads', express.static('uploads'));

app.use(errorHandler);
app.use('/auth', authRoutes);

app.use('/users', userRoutes);
app.use('/ambulances', ambulanceRoutes);

app.use('/trips', tripRoutes);
app.use('/hospitals', hospitalRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/family', familyRoutes);
app.use('/patient', patientRoutes);
app.use('/driver', driverRoutes);

sequelize.sync()
    .then(() => {
        server.listen(8000, () => {
            console.log('Server is running on port 8000');
        });
    })
    .catch(err => console.log(err));
