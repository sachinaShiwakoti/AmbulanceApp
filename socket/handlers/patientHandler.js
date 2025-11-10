const { Op } = require('sequelize');
const userService = require('../../services/userService');
const ambulanceService = require('../../services/ambulanceService');
const tripService = require('../../services/tripService');
const socketService = require('../services/socketService');
const { Ambulance, AmbulanceRequest, Trip, User, Hospital, Patient } = require('../../models');

const handleRequestAmbulance = async (socket, data) => {
    try {
        console.log("=== Ambulance Request Flow ===");
        console.log("Request Data:", data);

        if (!data.patient_id || !data.pickup_location_lat || !data.pickup_location_long) {
            console.error("Missing required data:", data);
            socket.emit("ambulance_response", {
                status: "error",
                message: "Missing required information. Please try again.",
            });
            return;
        }

        // Check for existing active request
        const existingRequest = await AmbulanceRequest.findOne({
            where: {
                patient_id: data.patient_id,
                status: {
                    [Op.in]: ['Pending', 'Accepted']
                }
            },
            order: [['createdAt', 'DESC']],
            include: [{
                model: User,
                as: 'requestPatient',
                attributes: ['id', 'name', 'phoneNumber']
            }]
        });

        if (existingRequest) {
            // delete existing request
            await existingRequest.update({ status: 'Cancelled' });
            // make the driver on that request available
            await Ambulance.update({ availability_status: 'Available' }, { where: { driver_id: existingRequest.driver_id } });
            // mark the trip on that request as cancelled instead of deleting it
            // preserve completed trips and historical data
            await Trip.update(
                { status: 'Cancelled' },
                { where: { request_id: existingRequest.id, status: { [Op.notIn]: ['Completed'] } } }
            );
            await existingRequest.save();
            // create new request
            await createNewRequest(socket, data);

            // await handleExistingRequest(socket, existingRequest);
        } else {
            await createNewRequest(socket, data);
        }
    } catch (error) {
        console.error("Error in request_ambulance:", error);
        socket.emit("ambulance_response", {
            status: "error",
            message: "An error occurred. Please try again.",
        });
    }
};

const handleExistingRequest = async (socket, existingRequest) => {
    console.log("Patient already has an active request:", existingRequest.id);


    // get aavilable ambulances and drivers
    const availableAmbulances = await Ambulance.findAll({
        where: { availability_status: 'Available' },
        include: [{
            model: User,
            as: 'ambulanceDriver',
            attributes: ['id', 'name', 'phoneNumber']
        }]
    });
    const availableDrivers = availableAmbulances.map(ambulance => ambulance.ambulanceDriver);

    const driver = await userService.getUser(availableDrivers[0].id);
    const driverSocketId = socketService.getDriverSocketId(driver.id);
    await existingRequest.update({ driver_id: driver.id, ambulance_id: availableAmbulances[0].id });
    console.log("request Patient :", existingRequest.requestPatient);
    if (driverSocketId) {
        socketService.getIo().to(driverSocketId).emit("new_request", {
            requestDetails: {
                requestId: existingRequest.id,
                patient_id: existingRequest.patient_id,
                pickup_location_lat: existingRequest.pickup_location_lat,
                pickup_location_long: existingRequest.pickup_location_long,
                patientName: existingRequest.requestPatient.name,
                patientPhone: existingRequest.requestPatient.phoneNumber,
                medical_history: existingRequest.requestPatient.medical_history
            }
        });
    }

    // Check for active trip
    // const activeTrip = await Trip.findOne({
    //     where: {
    //         request_id: existingRequest.id,
    //         status: {
    //             [Op.in]: ['Accepted', 'En Route', 'Completed']
    //         }
    //     },
    //     include: [{
    //         model: AmbulanceRequest,
    //         as: 'request',
    //         include: [{
    //             model: Hospital,
    //             as: 'destinationHospital',
    //             attributes: ['id', 'name', 'lat_lng', 'phone']
    //         }]
    //     }]
    // });

    // if (activeTrip) {
    //     await handleActiveTrip(socket, activeTrip, existingRequest);
    // } else {
    //     await handleAssignedDriver(socket, existingRequest);
    // }
};

const handleActiveTrip = async (socket, activeTrip, existingRequest) => {
    console.log("Active trip found:", activeTrip);
    const driver = await userService.getUser(activeTrip.driver_id);
    const ambulance = await Ambulance.findOne({ where: { driver_id: activeTrip.driver_id } });
    const hospital = activeTrip.request.destinationHospital;

    socket.emit("existing_request", {
        status: "success",
        requestId: existingRequest.id,
        trip: {
            id: activeTrip.id,
            status: activeTrip.status,
            driver_name: driver.name,
            driver_phone: driver.phoneNumber,
            vehicle_number: ambulance.vehicle_number,
            driver_lat: driver.latitude,
            driver_long: driver.longitude,
            end_lat: hospital.latitude,
            end_long: hospital.longitude,
            hospital_name: hospital.name,
            hospital_phone: hospital.phone
        }
    });
};

const handleAssignedDriver = async (socket, existingRequest) => {
    try {
        // Check if driver is available
        if (!existingRequest.driver_id) {
            // Find available drivers
            console.log("No driver assigned to request:", existingRequest.id);

            const availableAmbulances = await Ambulance.findAll({
                where: { availability_status: 'Available' },
                include: [{
                    model: User,
                    as: 'ambulanceDriver',
                    attributes: ['id', 'name', 'phoneNumber']
                }]
            });

            if (availableAmbulances.length === 0) {
                console.log("No available drivers found");
                socket.emit("ambulance_response", {
                    status: "error",
                    message: "No available ambulance drivers at the moment. Please try again later."
                });
                return;
            }

            // Select the nearest driver (you can implement your own logic here)
            const selectedAmbulance = availableAmbulances[0];
            const driver = selectedAmbulance.ambulanceDriver;

            console.log("Selected driver:", driver.id);

            // Update request with selected driver
            await existingRequest.update({
                driver_id: driver.id,
                status: 'Accepted'
            });

            // Add to active trip requests
            socketService.addActiveTripRequest(driver.id, {
                patientSocketId: socket.id,
                requestDetails: {
                    id: existingRequest.id,
                    patient_id: existingRequest.patient_id,
                    pickup_location_lat: existingRequest.pickup_location_lat,
                    pickup_location_long: existingRequest.pickup_location_long
                }
            });
            const requestPatient = await User.findOne({ where: { id: existingRequest.patient_id } });

            // Emit new request to the selected driver
            const driverSocketId = socketService.getDriverSocketId(driver.id);
            if (driverSocketId) {
                socketService.getIo().to(driverSocketId).emit("new_request", {
                    requestId: existingRequest.id,
                    patient_id: existingRequest.patient_id,
                    patientName: requestPatient.name,
                    patientPhone: requestPatient.phoneNumber,
                    pickup_location_lat: existingRequest.pickup_location_lat,
                    pickup_location_long: existingRequest.pickup_location_long
                });
            }

            // Get driver location from socketService
            const driverLocation = socketService.getAmbulanceLocation(driver.id);

            // Emit success response to patient
            socket.emit("existing_request", {
                status: "success",
                requestId: existingRequest.id,
                message: "Driver assigned to your request",
                driverDetails: {
                    name: driver.name,
                    phoneNumber: driver.phoneNumber,
                    vehicle_number: selectedAmbulance.vehicle_number,
                    latitude: driverLocation ? driverLocation.latitude : null,
                    longitude: driverLocation ? driverLocation.longitude : null
                }
            });
        } else {
            const driver = await userService.getUser(existingRequest.driver_id);
            if (!driver) {
                console.log("Driver not found for request:", existingRequest.id);
                socket.emit("ambulance_response", {
                    status: "error",
                    message: "Assigned driver is no longer available. Please try again later."
                });
                return;
            }

            const ambulance = await Ambulance.findOne({ where: { driver_id: existingRequest.driver_id } });
            if (!ambulance) {
                console.log("Ambulance not found for driver:", existingRequest.driver_id);
                socket.emit("ambulance_response", {
                    status: "error",
                    message: "Assigned ambulance is no longer available. Please try again later."
                });
                return;
            }

            if (ambulance.availability_status === 'Available') {
                // Get driver location from socketService
                const driverLocation = socketService.getAmbulanceLocation(driver.id);

                // Driver is assigned and available
                socket.emit("existing_request", {
                    status: "success",
                    requestId: existingRequest.id,
                    driverDetails: {
                        name: driver.name,
                        phoneNumber: driver.phoneNumber,
                        vehicle_number: ambulance.vehicle_number,
                        latitude: driverLocation ? driverLocation.latitude : null,
                        longitude: driverLocation ? driverLocation.longitude : null
                    }
                });
                // driverhandler.emit("new_Request");
                socketService.getIo().to(driver.id).emit("new_request", {
                    requestId: existingRequest.id,
                    patient_id: existingRequest.patient_id,
                    pickup_location_lat: existingRequest.pickup_location_lat,
                    pickup_location_long: existingRequest.pickup_location_long,
                    medical_history: existingRequest.requestPatient.medical_history
                });
            } else {
                // Driver is assigned but not available
                socket.emit("ambulance_response", {
                    status: "error",
                    message: "Assigned driver is currently unavailable. Please try again later."
                });
            }
        }
    } catch (error) {
        console.error("Error in handleAssignedDriver:", error);
        socket.emit("ambulance_response", {
            status: "error",
            message: "An error occurred while checking driver availability."
        });
    }
};

const createNewRequest = async (socket, data) => {
    try {
        console.log("Creating new request:", data);
        const newRequest = await tripService.createRequest(data);

        // Get available drivers
        const availableAmbulances = await Ambulance.findAll({
            where: { availability_status: 'Available' },
            include: [{
                model: User,
                as: 'ambulanceDriver',
                attributes: ['id', 'name', 'phoneNumber']
            }]
        });
        const requestPatient = await User.findOne({ where: { id: data.patient_id } });
        socketService.addPatientSocket(data.patient_id, socket.id);
        console.log("Available ambulances:", availableAmbulances);

        if (availableAmbulances.length === 0) {
            socket.emit("ambulance_response", {
                status: "error",
                message: "No available ambulance drivers at the moment. Please try again later."
            });
            return;
        }

        // Select the nearest driver (you can implement your own logic here)
        const selectedAmbulance = availableAmbulances[0];
        const driver = selectedAmbulance.ambulanceDriver;
        console.log("Selected driver:", driver);
        console.log("driver id:", driver.id);

        // Update request with selected driver
        await newRequest.update({
            driver_id: driver.id,
            status: 'Accepted'
        });

        // Add to active trip requests
        socketService.addActiveTripRequest(driver.id, {
            patientSocketId: socket.id,
            requestDetails: {
                id: newRequest.id,
                patient_id: data.patient_id,
                patientName: requestPatient.name,
                patientPhone: requestPatient.phoneNumber,
                pickup_location_lat: data.pickup_location_lat,
                pickup_location_long: data.pickup_location_long
            }
        });

        // Emit new request to the selected driver
        const driverSocketId = socketService.getDriverSocketId(driver.id);
        if (driverSocketId) {
            socketService.getIo().to(driverSocketId).emit("new_request",
                {
                    requestDetails: {
                        requestId: newRequest.id,
                        patient_id: data.patient_id,
                        patientName: requestPatient.name,
                        patientPhone: requestPatient.phoneNumber,
                        pickup_location_lat: data.pickup_location_lat,
                        pickup_location_long: data.pickup_location_long
                    }
                });
        }

        // Emit success response to patient
        socket.emit("ambulance_response", {
            status: "success",
            message: "Ambulance request created successfully",
            requestId: newRequest.id
        });

    } catch (error) {
        console.error("Error creating new request:", error);
        socket.emit("ambulance_response", {
            status: "error",
            message: "Failed to create ambulance request. Please try again."
        });
    }
};

const handlePatientReconnect = async (socket, data) => {
    try {
        console.log("=== Patient Reconnect Flow ===");
        console.log("Patient ID:", data.patient_id);
        console.log("Socket ID:", socket.id);

        // Store patient socket
        socketService.addPatientSocket(data.patient_id, socket.id);
        const patient = await User.findOne({
            where: { id: data.patient_id }, include: [{
                model: Patient,
                as: 'patientProfile',
                attributes: ['medical_history']
            }]
        });

        // Create new request
        const newRequest = await tripService.createRequest(data);
        console.log("Created new request:", newRequest.id);

        // Find available drivers
        const availableAmbulances = await Ambulance.findAll({
            where: { availability_status: 'Available' },
            include: [{
                model: User,
                as: 'ambulanceDriver',
                attributes: ['id', 'name', 'phoneNumber']
            }]
        });

        if (availableAmbulances.length === 0) {
            console.log("No available drivers found");
            socket.emit("ambulance_response", {
                status: "error",
                message: "No available ambulance drivers at the moment. Please try again later."
            });
            return;
        }

        // Select the nearest driver (you can implement your own logic here)
        const selectedAmbulance = availableAmbulances[0];
        const driver = selectedAmbulance.ambulanceDriver;

        console.log("Selected driver:", driver.id);



        // Emit new request to the selected driver
        const driverSocketId = socketService.getDriverSocketId(driver.id);
        if (driverSocketId) {
            socketService.getIo().to(driverSocketId).emit("new_request", {
                requestDetails: {
                    requestId: newRequest.id,
                    patient_id: data.patient_id,
                    pickup_location_lat: data.pickup_location_lat,
                    pickup_location_long: data.pickup_location_long,
                    patientName: patient.name,
                    patientPhone: patient.phoneNumber,
                    medical_history: patient.patientProfile.medical_history
                }
            });
        }

        // Emit success response to patient
        socket.emit("ambulance_response", {
            status: "success",
            message: "Ambulance request created successfully. Waiting for driver to accept.",
            requestId: newRequest.id,
            driverDetails: {
                name: driver.name,
                phoneNumber: driver.phoneNumber,
                vehicle_number: selectedAmbulance.vehicle_number,
            }
        });
    } catch (error) {
        console.error("Error in patient_reconnect:", error);
        socket.emit("error", { message: "Internal server error" });
    }
};

const handlePatientDisconnect = async (patientId) => {
    try {
        console.log("=== Patient Disconnect Flow ===");
        console.log("Patient ID:", patientId);

        // Find all pending requests for this patient
        const pendingRequests = await AmbulanceRequest.findAll({
            where: {
                patient_id: patientId,
                status: 'Pending'
            }
        });

        console.log(`Found ${pendingRequests.length} pending requests for patient ${patientId}`);

        // Cancel all pending requests
        for (const request of pendingRequests) {
            await request.update({ status: 'Cancelled' });
            console.log(`Cancelled request ${request.id}`);
        }

        // Find all accepted requests for this patient
        const acceptedRequests = await AmbulanceRequest.findAll({
            where: {
                patient_id: patientId,
                status: 'Accepted'
            }
        });

        console.log(`Found ${acceptedRequests.length} accepted requests for patient ${patientId}`);

        // For each accepted request, find and cancel any pending trips
        for (const request of acceptedRequests) {
            const pendingTrips = await Trip.findAll({
                where: {
                    request_id: request.id,
                    status: {
                        [Op.in]: ['Accepted', 'En Route', 'Picked Up'],
                        [Op.notIn]: ['Cancelled', 'Completed']
                    }
                }
            });

            console.log(`Found ${pendingTrips.length} pending trips for request ${request.id}`);

            // Cancel all pending trips
            for (const trip of pendingTrips) {
                await trip.update({ status: 'Cancelled' });
                console.log(`Cancelled trip ${trip.id}`);

                // Notify driver about trip cancellation
                const driverSocketId = socketService.getDriverSocketId(trip.driver_id);
                if (driverSocketId) {
                    socketService.getIo().to(driverSocketId).emit("trip_cancelled", {
                        tripId: trip.id,
                        requestId: request.id,
                        message: "Patient disconnected. Trip has been cancelled."
                    });
                }
            }
        }

        // Remove patient socket
        socketService.removePatientSocket(patientId);
        console.log(`Removed socket for patient ${patientId}`);

    } catch (error) {
        console.error("Error in patient_disconnect:", error);
    }
};

const handleCancelTrip = async (socket, data) => {
    try {
        console.log("=== Cancel Trip Flow ===");
        console.log("Request ID:", data.requestId);
        const request = await AmbulanceRequest.findOne({ where: { id: data.requestId } });
        if (!request) {
            console.log("⚠️ Request not found for this request.", data.requestId);
            return;
        }
        if (request.status === 'Pending') {
            await request.update({ status: 'Cancelled' });
            console.log(`Cancelled request ${request.id}`);
            if (request.driver_id) {
                const driverSocketId = socketService.getDriverSocketId(request.driver_id); //
                if (driverSocketId) {
                    socketService.getIo().to(driverSocketId).emit("trip_cancelled", {
                        tripId: trip.id,
                        requestId: request.id,
                        message: "Patient disconnected. Trip has been cancelled."
                    });
                }
            }
        }
        else if (request.status === 'Accepted') {
            console.log("⚠️ Request is not pending.", data.requestId);
            const trip = await Trip.findOne({ where: { request_id: data.requestId } });
            if (!trip) {
                console.log("⚠️ Trip not found for this request.", data.requestId);
                return;
            }
            if (trip.status === 'En Route' || trip.status === 'Picked Up') {
                await trip.update({ status: 'Cancelled' });
                console.log(`Cancelled trip ${trip.id}`);
                console.log("Request Driver ID:", request.driver_id);//this is 4
                const driverSocketId = socketService.getDriverSocketId(request.driver_id);
                console.log("Driver Socket ID:", driverSocketId); // this is undefiend 
                if (driverSocketId) {
                    socketService.getIo().to(driverSocketId).emit("trip_cancelled", {
                        tripId: trip.id,
                        requestId: request.id,
                        message: "Patient disconnected. Trip has been cancelled."
                    });
                }
            }
            else {
                console.log("⚠️ Trip is not en route or picked up.", data.requestId);
            }
        }
    } catch (error) {
        console.error("Error in cancel_trip:", error);
    }
};

module.exports = {
    handleRequestAmbulance,
    handlePatientReconnect,
    handlePatientDisconnect,
    handleCancelTrip
}; 