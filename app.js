const express = require('express');
const bodyParser = require('body-parser');
const cookieParser = require('cookie-parser');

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
const { initializeSocket, getIo } = require('./utils/socket');

const http = require('http');
const Ambulance = require('./models/ambulance');
const { where } = require('sequelize');
const ambulanceService = require('./services/ambulanceService');
const tripService = require('./services/tripService');
const userSerivce = require('./services/userService');
const Trip = require('./models/trip');
const Hospital = require('./models/hospital');
const AmbulanceRequest = require('./models/ambulanceRequest');
const User = require('./models/user');

const app = express();
const server = http.createServer(app);
// Initialize WebSocket
initializeSocket(server);

const driverSockets = {};
const adminSockets = new Set();
const ambulanceLocations = {};
const activeTripRequests = {}; // Store active request (driver-patient mapping)
const activeTrips = {}; // Store active trips (driver-patient mapping)

// Handle driver socket connection
getIo().on('connection', (socket) => {
    console.log('New user connected:', socket.id);

    // When a driver logs in, associate them with a specific socket ID (driver_id)
    socket.on('driver_login', async (driver_id) => {
        driverSockets[driver_id] = socket.id; // Store the socket ID for the driver
        console.log(`Driver ${driver_id} logged in and connected with socket ${socket.id}`);
        await Ambulance.update({ availability_status: 'Available' }, { where: { driver_id } });
        
        // Only show patient details if there's an active request for this driver
        if (activeTripRequests[driver_id]) {
            const { patientSocketId, tripDetails, requestDetails } = activeTripRequests[driver_id];
            const patient = await userSerivce.getUser(requestDetails.patient_id);
            const requestDetailsWithPatient = {
                id: requestDetails.id,
                patientName: patient.name,
                patientPhoneNumber: patient.phoneNumber,
                patientMedicalHistory: patient.patient.medical_history,
                ...requestDetails.dataValues
            };
            socket.emit("new_request", { requestDetails: requestDetailsWithPatient });
        } else {
            // If no active request, just emit a simple login success message
            socket.emit("login_success", {
                message: "Successfully logged in as driver",
                driver_id: driver_id
            });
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
            const driverId = Object.keys(activeTripRequests).find(
                id => activeTripRequests[id].requestDetails.id === request_id
            );

            if (!driverId) {
                console.log('No active trip request found for:', request_id);
                return;
            }
            console.log("trip", trip.toJSON());

            const { patientSocketId } = activeTripRequests[driverId];
            const driverSocketId = driverSockets[driverId];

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
            getIo().to(patientSocketId).emit('trip_end_location', endLocation);
            
            // Emit to driver
            getIo().to(driverSocketId).emit('trip_end_location', endLocation);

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
            const driverId = Object.keys(activeTripRequests).find(
                id => activeTripRequests[id].requestDetails.id === request_id
            );

            if (!driverId) {
                console.log('No active trip request found for:', request_id);
                return;
            }

            const { patientSocketId } = activeTripRequests[driverId];
            const driverSocketId = driverSockets[driverId];

            // Update trip status to "Completed"
            await trip.update({ 
                status: "Completed",
                end_time: new Date()
            });
            console.log('Updated trip status to Completed');

            // Update ambulance status to Available
            await Ambulance.update(
                { availability_status: 'Available' },
                { where: { driver_id: driverId } }
            );

            // Clear the location update interval
            if (activeTripRequests[driverId]?.locationInterval) {
                clearInterval(activeTripRequests[driverId].locationInterval);
            }

            // Remove from active trips
            delete activeTripRequests[driverId];

            // Emit trip completion to both patient and driver
            const completionMessage = {
                message: "Trip completed successfully",
                trip_id: trip.id,
                end_time: new Date()
            };

            console.log('Emitting trip completion:', completionMessage);
            
            // Emit to patient
            getIo().to(patientSocketId).emit('trip_completed', completionMessage);
            
            // Emit to driver
            getIo().to(driverSocketId).emit('trip_completed', completionMessage);

        } catch (error) {
            console.error('Error in complete_trip:', error);
        }
    });

    socket.on("driver_location_update", async (data) => {
        console.log("📍 Driver location update received:", data);
        const { driver_id, latitude, longitude } = data;
        
        if (!driver_id || !latitude || !longitude) {
            console.log("⚠️ Invalid location data received. Missing fields:", {
                driver_id: !!driver_id,
                latitude: !!latitude,
                longitude: !!longitude
            });
            return;
        }

        try {
            console.log("Updating location for driver:", driver_id);
            // Update location in database
            await ambulanceService.setAmbulanceLocation(driver_id, latitude, longitude);
            
            // Get driver details
            const driver = await userSerivce.getUser(driver_id);
            const ambulance = await Ambulance.findOne({ where: { driver_id } });
            
            // Store location in memory with driver details
            ambulanceLocations[driver_id] = { 
                latitude, 
                longitude,
                timestamp: new Date().toISOString(),
                driver_name: driver.name,
                vehicle_number: ambulance?.vehicle_number || 'N/A',
                availability_status: ambulance?.availability_status || 'Unknown'
            };
            
            console.log("Current ambulance locations:", ambulanceLocations);
            
            // Emit to admin dashboard immediately
            adminSockets.forEach((adminSocket) => {
                console.log("Sending location update to admin:", adminSocket);
                getIo().to(adminSocket).emit("ambulance_locations", ambulanceLocations);
            });
        } catch (error) {
            console.error("Error updating driver location:", error);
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
                    as: 'driver',
                    attributes: ['vehicle_number', 'availability_status']
                }]
            });
            
            // Update ambulanceLocations with driver details
            for (const driver of drivers) {
                const ambulance = driver.driver;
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
            getIo().to(socket.id).emit("ambulance_locations", ambulanceLocations);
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
                    as: 'driver',
                    attributes: ['vehicle_number', 'availability_status']
                }]
            });
            
            // Update ambulanceLocations with all driver details
            for (const driver of drivers) {
                const ambulance = driver.driver;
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
                getIo().to(adminSocket).emit("ambulance_locations", ambulanceLocations);
            });
        } catch (error) {
            console.error("Error updating driver details for periodic update:", error);
        }
    }, 15000);

    socket.on("request_ambulance", async (data) => {


        try {
            // Create an ambulance request
            const request = await tripService.createRequest(data);

            const patient = await userSerivce.getUser(request.patient_id);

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


            activeTripRequests[selectedDriverId] = { patientSocketId: socket.id, tripDetails: data, requestDetails: request };

            const requestDetails = {
                id: request.id,
                patientName: patient.name,
                patientPhoneNumber: patient.phoneNumber,
                patientMedicalHistory: patient.patient.medical_history,
                ...request.dataValues
            };

            socket.to(driverSocketId).emit("new_request", { requestDetails: requestDetails });


        } catch (error) {
            console.log("🚨 Error creating ambulance request:", error);
            socket.emit("ambulance_response", {
                status: "error",
                message: "An error occurred while creating the ambulance request.",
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

        const { patientSocketId, tripDetails, requestDetails } = activeTripRequests[driverId];
        console.log("Debug - Patient Socket ID:", patientSocketId);
        console.log("Debug - Active Trip Requests:", activeTripRequests);
        console.log("Debug - Driver Sockets:", driverSockets);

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
            getIo().to(patientSocketId).emit("trip_accepted", tripAcceptedData);
            getIo().to(driverSockets[driverId]).emit("trip_accepted", {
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

                getIo().to(patientSocketId).emit("driver_location_update", driverLocation);
            }, 5000); // Send every 5 seconds

            // Store the interval reference so it can be cleared later
            activeTripRequests[driverId].locationInterval = locationInterval;

        } catch (error) {
            console.log("⚠️ Error accepting trip:", error);
            socket.emit("trip_response", {
                status: "error",
                message: "An error occurred while accepting the trip.",
            });
        }
    });
    socket.on("cancel_trip", async ({ requestId, cancelledBy }) => {
        console.log(`🚨 Trip ${requestId} cancelled by ${cancelledBy}`);

        // Find the driver assigned to this request
        const driverId = Object.keys(activeTripRequests).find(
            (id) => activeTripRequests[id].requestDetails.id === requestId
        );

        if (!driverId) {
            console.log("⚠️ No active trip found for this request.");
            return;
        }

        const { patientSocketId, tripDetails } = activeTripRequests[driverId];

        // If the patient cancels
        if (cancelledBy === "patient") {
            console.log(`❌ Trip ${requestId} cancelled by the patient.`);

            // Notify the driver
            socket.to(driverSockets[driverId]).emit("trip_cancelled", {
                message: "The patient has cancelled the request.",
            });

            // Remove the trip from active trips
            delete activeTripRequests[driverId];

            return;
        }

        // If the driver cancels
        if (cancelledBy === "driver") {
            console.log(`❌ Trip ${requestId} cancelled by the driver.`);

            // Remove this trip
            delete activeTripRequests[driverId];

            // Find a new available driver
            const availableDriverIds = Object.keys(driverSockets).filter(
                (id) => id !== driverId
            );

            if (availableDriverIds.length === 0) {
                console.log("❌ No replacement driver found.");

                // Notify the patient
                socket.to(patientSocketId).emit("trip_cancelled", {
                    message: "Your driver cancelled, and no other ambulances are available.",
                });

                return;
            }

            // Assign a new driver
            const newDriverId = availableDriverIds[0];
            const newDriverSocketId = driverSockets[newDriverId];

            console.log(`🚑 Reassigning trip to Driver ID: ${newDriverId}`);

            // Store new trip details
            activeTripRequests[newDriverId] = { patientSocketId, tripDetails };

            // Get patient details
            const patient = await userSerivce.getUser(tripDetails.patient_id);
            const requestDetails = {
                id: tripDetails.id,
                patientName: patient.name,
                patientPhoneNumber: patient.phoneNumber,
                patientMedicalHistory: patient.patient.medical_history,
                ...tripDetails
            };

            // Notify the new driver
            socket.to(newDriverSocketId).emit("new_request", { requestDetails });

            return;
        }
    });


    // socket.on("request_ambulance", async (data) => {
    //     console.log("Ambulance requested:", data);

    //     // Here you can find the nearest driver or any other logic
    //     const driver = driverSockets[0]; // For example, pick the first available driver
    //     const driverIds = Object.keys(driverSockets)


    //     try {
    //         const availableAmbulances = await ambulanceService.getAvailableAmbulances(driverIds);
    //         const filteredDriverSockets = Object.fromEntries(
    //             Object.entries(driverSockets).filter(([driverId]) =>
    //                 availableAmbulances.some(
    //                     (ambulance) =>
    //                         ambulance.driver_id === Number(driverId) && ambulance.availability_status === 'Available'
    //                 )
    //             )
    //         );
    //         // Pick the first available driver (or implement nearest driver logic)
    //         const availableDriverIds = Object.keys(filteredDriverSockets);
    //         if (availableDriverIds.length === 0) {
    //             console.log("No available drivers found.");
    //             return;
    //         }

    //         const selectedDriverId = availableDriverIds[0]; // Pick the first one
    //         const driverSocketId = filteredDriverSockets[selectedDriverId];

    //         console.log(`Assigning request to driver ID: ${selectedDriverId}`);

    //         socket.to(driverSocketId).emit("new_request", { tripDetails: data });
    //     } catch (error) {
    //         console.log("Error: ", error);
    //     }
    //     // try {

    //     //     const availableAmbulance = ambulanceService.getAvailableAmbulance(driverIds);
    //     //     if (availableAmbulance) {
    //     //         socket.emit("ambulance_response",
    //     //             {
    //     //                 status: "success",
    //     //                 message: "Ambulance found",
    //     //                 data: availableAmbulance
    //     //             }
    //     //         );
    //     //     } else {
    //     //         socket.emit("ambulance_response",
    //     //             {
    //     //                 status: "error",
    //     //                 message: "Ambulance not found",
    //     //                 data: null
    //     //             }
    //     //         );
    //     //     }
    //     // } catch (error) {
    //     //     console.log("Error: ", error);
    //     // }
    //     // Emit the response back to the patient with driver details

    // });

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


// app.use('/file-upload',
//     multer({ storage: fileStorage, fileFilter: fileFilter }).single('file'),
//     fileUploadRoutes);



app.use(errorHandler);
app.use('/auth', authRoutes);

app.use('/users', userRoutes);
app.use('/ambulances', ambulanceRoutes);

app.use('/trips', tripRoutes);
app.use('/hospitals', hospitalRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/family', familyRoutes);



sequelize.sync()
    .then(() => {
        server.listen(8000, () => {
            console.log('Server is running on port 8000');
        });
    })
    .catch(err => console.log(err));
