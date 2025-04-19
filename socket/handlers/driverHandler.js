const { Op } = require('sequelize');
const userService = require('../../services/userService');
const ambulanceService = require('../../services/ambulanceService');
const socketService = require('../services/socketService');
const { Ambulance, AmbulanceRequest, Trip, User, Hospital, Patient } = require('../../models');
const { getNearestHospital } = require('../../services/hospitalService');

const handleDriverLogin = async (socket, driver_id) => {
    try {
        // Check if driver exists and is valid
        const driver = await userService.getUser(driver_id);
        if (!driver) {
            socket.emit('login_error', { message: 'Invalid driver ID' });
            return;
        }

        // Store socket ID and update driver status
        socketService.addDriverSocket(driver_id, socket.id);
        await Ambulance.update(
            { availability_status: 'Available' },
            { where: { driver_id } }
        );

        console.log(`Driver ${driver_id} logged in and connected with socket ${socket.id}`);

        // Emit login success
        socket.emit("login_success", {
            message: "Successfully logged in as driver",
            driver_id: driver_id
        });
    } catch (error) {
        console.error('Error in driver_login:', error);
        socket.emit('login_error', { message: 'Internal server error' });
    }
};

const handleActiveRequest = async (socket, activeRequest) => {
    try {
        // const { patientSocketId, requestDetails } = activeRequest;
        const requestDetails = {
            patientId: activeRequest.requestPatient.id,
            patientName: activeRequest.requestPatient.name,
            pickup_location_lat: activeRequest.pickup_location_lat,
            pickup_location_long: activeRequest.pickup_location_long,
            medical_history: activeRequest.requestPatient.medical_history
        }
        socket.emit("new_request", {
            requestDetails: requestDetails
        });
    } catch (error) {
        console.error("Error in handleActiveRequest:", error);
    }
};



const handleDriverLocationUpdate = async (socket, data) => {
    try {
        const { driver_id, latitude, longitude } = data;
        console.log("Received driver location update:", data);

        if (!driver_id || !latitude || !longitude) {
            console.log("⚠️ Invalid location data received");
            return;
        }

        // Update location in database
        await ambulanceService.setAmbulanceLocation(driver_id, latitude, longitude);

        // Get driver details
        const driver = await userService.getUser(driver_id);
        const ambulance = await Ambulance.findOne({ where: { driver_id } });

        // Update location in memory
        socketService.updateAmbulanceLocation(driver_id, {
            latitude,
            longitude,
            driver_name: driver.name,
            vehicle_number: ambulance?.vehicle_number || 'N/A',
            availability_status: ambulance?.availability_status || 'Unknown'
        });

        // Handle active trip location updates
        const activeTrip = socketService.getActiveTrip(driver_id);
        if (activeTrip?.patientSocketId) {
            const trip = await Trip.findOne({
                where: { id: activeTrip.tripId },
                include: [{
                    model: AmbulanceRequest,
                    as: 'request',
                    include: [{
                        model: Hospital,
                        as: 'destinationHospital',
                        attributes: ['id', 'name', 'lat_lng', 'phone']
                    }]
                }]
            });

            if (trip) {
                const hospital = trip.request.destinationHospital;
                const [hospitalLat, hospitalLong] = hospital.lat_lng.split(',').map(coord => parseFloat(coord.trim()));

                socket.to(activeTrip.patientSocketId).emit("driver_location_update", {
                    request_id: activeTrip.requestId,
                    latitude,
                    longitude,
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
        console.error('Error in driver_location_update:', error);
    }
};


const handleAcceptTrip = async (socket, { requestId, driverId }) => {
    // update request to Accepted
    // give end_lat , end_long to destination as nearest hospital from pickup location and 
    // assign ambulance to request
    // create a trip
    // give start_lat , start_long to pickup location from request
    // assign hospital to trip
    // update trip status to En Route
    // emit trip accepted to patient
    // start location updates
    try {
        console.log(`✅ Driver ${driverId} accepted the request for ${requestId}.`);

        const request = await AmbulanceRequest.findOne({ where: { id: requestId } });
        if (!request) {
            console.log("⚠️ Request not found for this request.", requestId);
            return;
        }
        const driver = await User.findOne({ where: { id: driverId } });
        if (!driver) {
            console.log("⚠️ Driver not found for this request.", driverId);
            return;
        }
        const nearestHospital = await getNearestHospital(request.pickup_location_lat, request.pickup_location_long);
        if (!nearestHospital) {
            console.log("⚠️ Nearest hospital not found for this request.", requestId);
            return;
        }
        const ambulance = await Ambulance.findOne({ where: { driver_id: driverId } });
        if (!ambulance) {
            console.log("⚠️ Ambulance not found for this driver.", driverId);
            return;
        }
        const patient = await User.findOne({
            where: { id: request.patient_id },
            include: [{ model: Patient, as: 'patientProfile' }]
        });
        if (!patient) {
            console.log("⚠️ Patient not found for this request.", requestId);
            return;
        }
        await request.update({ status: 'Accepted', driver_id: driverId, hospital_id: nearestHospital.hospital.id, ambulance_id: ambulance.id });

        console.log("Request Updated:", request);
        if (socketService.getActiveTrip(driverId)) {
            console.log("⚠️ Driver already has an active trip.");
            return;
        }

        const trip = await Trip.create({
            request_id: requestId,
            status: 'En Route',
            start_lat: request.pickup_location_lat,
            start_long: request.pickup_location_long,
            end_lat: nearestHospital.hospital.lat_lng.split(',')[0],
            end_long: nearestHospital.hospital.lat_lng.split(',')[1],
        });

        // Emit trip acceptance
        const tripAcceptedData = {
            driverId: driver.id,
            driverName: driver.name,
            driverPhoneNumber: driver.phoneNumber,
            vehicleNumber: ambulance.vehicle_number,
            message: "Your ambulance is on the way!",
            tripId: trip.id,
            patientId: request.patient_id,
            requestId: trip.request_id,
            patientName: patient.name,
            patientPhoneNumber: patient.phoneNumber,
            medical_history: patient.patientProfile.medical_history,
            pickup_location_lat: request.pickup_location_lat,
            pickup_location_long: request.pickup_location_long,
            hospital_id: nearestHospital.id,
            hospital_name: nearestHospital.name,
            end_lat: nearestHospital.hospital.lat_lng.split(',')[0],
            end_long: nearestHospital.hospital.lat_lng.split(',')[1],
            hospital_phone: nearestHospital.phone


        };

        const patientSocketId = socketService.getPatientSocketId(request.patient_id);
        console.log("Patient Socket ID:", patientSocketId);
        console.log("Trip Accepted Data:", tripAcceptedData);
        socket.to(patientSocketId).emit("trip_accepted", tripAcceptedData);
        socket.emit("trip_accepted", {
            ...tripAcceptedData,
            message: "Trip accepted successfully"
        });
        socket.emit("trip_accepted", {
            ...tripAcceptedData,

            message: "Trip accepted successfully"
        });

        // Start location updates
        const locationInterval = setInterval(async () => {
            const driverLocation = await ambulanceService.getAmbulanceLocation(ambulance.id);
            if (driverLocation) {
                socket.to(patientSocketId).emit("driver_location_update", driverLocation);
            }
        }, 5000);

        socketService.setTripRequestLocationInterval(requestId, locationInterval);
    } catch (error) {
        console.error("Error accepting trip:", error);
        socket.emit("trip_response", {
            status: "error",
            message: "An error occurred while accepting the trip.",
        });
    }
};

const handleStartTrip = async (socket, { request_id }) => {
    try {
        const request = await AmbulanceRequest.findOne({
            where: { id: request_id },
            include: [{ model: Hospital, as: 'destinationHospital' }]
        }


        );
        if (!request) {
            console.log("⚠️ Request not found for this request.", request_id);
            return;
        }
        const trip = await Trip.findOne({ where: { request_id: request_id } });
        if (!trip) {
            console.log("⚠️ Trip not found for this request.", request_id);
            return;
        }
        await trip.update({ status: 'Picked Up' });
        const patientSocketId = socketService.getPatientSocketId(request.patient_id);
        console.log("Trip Started:", trip);
        console.log("Patient Socket ID:", patientSocketId);
        socket.to(patientSocketId).emit("trip_started", {
            tripDetails: { ...trip, hospital_name: request.destinationHospital.name, hospital_phone: request.destinationHospital.phone },
            message: "Your ambulance has picked you up!"
        });
        socket.emit("trip_started_response", {
            // tripDetails: {...trip, hospital_name: request.destinationHospital.name, hospital_phone: request.destinationHospital.phone},
            message: "Trip started successfully"
        });

    } catch (error) {
        console.error("Error starting trip:", error);
    }
};

const handleDriverDisconnect = async (driverId) => {
    try {
        socketService.removeDriverSocket(driverId);
        await Ambulance.update(
            { availability_status: 'Offline' },
            { where: { driver_id: driverId } }
        );
        console.log(`Driver ${driverId} disconnected`);
    } catch (error) {
        console.error('Error handling driver disconnect:', error);
    }
};

const handleCompleteTrip = async (socket, data) => {
    try {
        console.log("=== Complete Trip Flow ===");
        console.log("Request ID:", data.request_id);

        const trip = await Trip.findOne({ where: { request_id: data.request_id } });
        if (!trip) {
            console.log("⚠️ Trip not found for this request.", data.request_id);
            return;
        }

        await trip.update({ status: 'Completed' });
        const request = await AmbulanceRequest.findOne({ where: { id: data.request_id } });

        const ambulance = await Ambulance.findOne({ where: { id: request.ambulance_id } });
        await ambulance.update({ availability_status: 'Available' });
        console.log(`Completed trip ${trip.id}`);

        // Notify the patient
        const patientSocketId = socketService.getPatientSocketId(request.patient_id);
        console.log("Patient Socket ID:", patientSocketId);
        if (patientSocketId) {
            socketService.getIo().to(patientSocketId).emit("trip_completed", {
                tripId: trip.id,
                requestId: data.request_id,
                message: "Trip has been completed successfully."
            });
        }
    } catch (error) {
        console.error("Error in complete_trip:", error);
    }
};

const handleRejectTrip = async (socket, data) => {
    try {
        console.log("=== Reject Trip Flow ===");
        console.log("Request ID:", data.requestId);
        console.log("Driver ID:", data.driverId);

        const request = await AmbulanceRequest.findOne({ where: { id: data.requestId } });
        if (!request) {
            console.log("⚠️ Request not found for this request.", data.requestId);
            return;
        }

        // Update request status to rejected
        console.log(`Rejected request ${request.id}`);

        // Notify the patient
        const patientSocketId = socketService.getPatientSocketId(request.patient_id);
        if (patientSocketId) {
            socketService.getIo().to(patientSocketId).emit("rejected_trip", {
                requestId: request.id,
                message: "Your request has been rejected by the driver."
            });
        }
    } catch (error) {
        console.error("Error in reject_trip:", error);
    }
};

module.exports = {
    handleDriverLogin,
    handleDriverLocationUpdate,
    handleAcceptTrip,
    handleDriverDisconnect,
    handleStartTrip,
    handleCompleteTrip,
    handleRejectTrip
}; 