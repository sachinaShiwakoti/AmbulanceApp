const { Op } = require("sequelize");
const { getIo } = require("../utils/socket"); // Import socket utility

const hospitalService = require("./hospitalService");
const { Ambulance, Hospital , Trip, User, AmbulanceRequest } = require('../models/index');

// 🚀 Create an ambulance request
const createRequest = async ({ patient_id, pickup_location_lat, pickup_location_long, severity, reason }) => {
    try {
        const existingPendingRequest = await AmbulanceRequest.findOne({
            where: {
                patient_id,
                status: "Pending"
            }
        });

        if (existingPendingRequest) {
            getIo().emit("newRequest", existingPendingRequest);
            return existingPendingRequest;
        }

        const request = await AmbulanceRequest.create({
            patient_id,
            pickup_location_lat: pickup_location_lat,
            pickup_location_long: pickup_location_long,
            severity,
            reason
        });

        // Notify all available drivers
        getIo().emit("newRequest", request);

        return request.toJSON();
    } catch (error) {
        console.error("Error creating request:", error);
        throw new Error("Failed to create request");
    }
};

// 🚑 Accept a request and create a trip
const acceptRequest = async ({ request_id, driver_id, ambulance_id }) => {
    try {
        console.log("Starting acceptRequest with:", { request_id, driver_id, ambulance_id });
        
        const request = await AmbulanceRequest.findByPk(request_id);
        if (!request) {
            throw new Error("Request not found");
        }
        console.log("Found request:", request.toJSON());

        // Find nearest hospital
        console.log("Finding nearest hospital for coordinates:", {
            lat: request.pickup_location_lat,
            long: request.pickup_location_long
        });
        
        const { hospital } = await hospitalService.getNearestHospital(
            request.pickup_location_lat,
            request.pickup_location_long
        );
        console.log("Found nearest hospital:", hospital.toJSON());

        // Parse hospital coordinates
        const [hospitalLat, hospitalLong] = hospital.lat_lng.split(',').map(coord => parseFloat(coord.trim()));
        console.log("Parsed hospital coordinates:", { hospitalLat, hospitalLong });

        // Update request with all necessary information
        await request.update({
            status: "Accepted",
            driver_id,
            ambulance_id,
            hospital_id: hospital.id
        });
        console.log("Updated request with driver, ambulance and hospital information");

        // Create trip with all necessary information
        const trip = await Trip.create({
            request_id,
            driver_id,
            ambulance_id,
            status: "En Route",
            start_lat: request.pickup_location_lat,
            start_long: request.pickup_location_long,
            end_lat: hospitalLat,
            end_long: hospitalLong,
            hospital_id: hospital.id,
            start_time: new Date()
        });
        console.log("Created trip:", trip.toJSON());

        return trip;
    } catch (error) {
        console.error("Error in acceptRequest:", error);
        throw error;
    }
};

// 🚗 Update trip status (e.g., "En Route", "Arrived", "Completed")
const updateTripStatus = async (tripId, newStatus) => {
    try {
        console.log("Trip ID:", tripId, "New Status:", newStatus);
        const trip = await Trip.findByPk(tripId);
        if (!trip) throw new Error("Trip not found");

        trip.status = newStatus;
        await trip.save();

        // Notify users in real-time
        getIo().emit("tripUpdated", { tripId, status: newStatus });

        return trip;
    } catch (error) {
        console.error("Error updating trip status:", error);
        throw new Error("Failed to update trip status");
    }
};

// ✅ Mark the trip as completed (Update AmbulanceRequest too)
const completeTrip = async (tripId, end_lat, end_long) => {
    try {
        const trip = await Trip.findByPk(tripId);
        if (!trip) throw new Error("Trip not found");

        trip.status = "Completed";
        trip.end_lat = end_lat;
        trip.end_long = end_long;
        trip.end_time = new Date();
        await trip.save();

        // Update ambulance request as completed
        const request = await AmbulanceRequest.findByPk(trip.request_id);
        if (request) {
            request.status = "Completed";
            await request.save();
        }

        // Notify users
        getIo().emit("tripCompleted", { tripId });

        return trip;
    } catch (error) {
        console.error("Error completing trip:", error);
        throw new Error("Failed to complete trip");
    }
};

// 🏥 Get all active trips for a driver
const getActiveTripsForDriver = async (driver_id) => {
    try {
        return await Trip.findAll({
            where: {
                status: { [Op.not]: "Completed" },
                "$AmbulanceRequest.driver_id$": driver_id
            },
            include: [AmbulanceRequest]
        });
    } catch (error) {
        console.error("Error fetching trips:", error);
        throw new Error("Failed to fetch trips");
    }
};


const getAllTrips = async () => {
    try {
        const trips = await Trip.findAll({
            include: [
                {
                    model: AmbulanceRequest,
                    include: [
                        { model: User, as: 'patient', attributes: ['id', 'name'] },
                        { model: User, as: 'driver', attributes: ['id', 'name'] }
                    ]
                }
            ]
        });

        // Transform data to match the required format
        const formattedTrips = trips.map(trip => ({
            id: trip.id,
            request_id: trip.ambulance_request?.id || null,
            status: trip.status,
            start_time: trip.start_time,
            end_time: trip.end_time,
            start_lat: trip.start_lat,
            start_long: trip.start_long,
            end_lat: trip.end_lat,
            end_long: trip.end_long,
            createdAt: trip.createdAt,
            updatedAt: trip.updatedAt,
            ambulance_request_id: trip.ambulance_request?.id || null,
            patient_id: trip.ambulance_request?.patient_id || null,
            pickup_location_lat: trip.ambulance_request?.pickup_location_lat || null,
            pickup_location_long: trip.ambulance_request?.pickup_location_long || null,
            hospital_id: trip.ambulance_request?.hospital_id || null,
            ambulance_id: trip.ambulance_request?.ambulance_id || null,
            request_time: trip.ambulance_request?.request_time || null,
            severity: trip.ambulance_request?.severity || null,
            reason: trip.ambulance_request?.reason || null,
            driver_id: trip.ambulance_request?.driver_id || null,
            patient_name: trip.ambulance_request?.patient?.name || null,
            driver_name: trip.ambulance_request?.driver?.name || null
        }));

        return formattedTrips;
    } catch (error) {
        console.error("Error fetching trips:", error);
        throw new Error("Failed to fetch trips");
    }
};

// Get all trips for a specific patient
const getPatientTrips = async (patientId, page = 1, limit = 10) => {
    try {
        const offset = (page - 1) * limit;

        const { count, rows } = await Trip.findAndCountAll({
            include: [{
                model: AmbulanceRequest,
                where: { patient_id: patientId },
                include: [{
                    model: Hospital,
                    attributes: ['id', 'name', 'phone', 'lat_lng']
                }, {
                    model: User,
                    as: 'driver',
                    attributes: ['id', 'name', 'phoneNumber'],
                    include: [{
                        model: Ambulance,
                        as: 'driver',
                        attributes: ['vehicle_number']
                    }]
                }]
            }],
            order: [['createdAt', 'DESC']],
            limit: limit,
            offset: offset
        });

        // Flatten the response for easier frontend consumption
        const flattenedTrips = rows.map(trip => {
            const request = trip.ambulance_request;
            const driver = request?.driver;
            const ambulance = driver?.driver;

            return {
                trip_id: trip.id,
                request_id: request.id,
                status: trip.status,
                created_at: trip.createdAt,
                end_time: trip.end_time,
                hospital_name: request.hospital.name,
                hospital_phone: request.hospital.phone,
                driver_name: driver?.name || 'Not Assigned',
                driver_phone: driver?.phoneNumber || 'Not Assigned',
                vehicle_number: ambulance?.vehicle_number || 'Not Assigned',
                severity: request.severity,
                reason: request.reason,
                pickup_location: `${request.pickup_location_lat}, ${request.pickup_location_long}`,
                dropoff_location: request.hospital.lat_lng
            };
        });

        return {
            trips: flattenedTrips,
            total: count,
            current_page: page,
            total_pages: Math.ceil(count / limit),
            limit: limit
        };
    } catch (error) {
        console.error('Error in getPatientTrips:', error);
        throw error;
    }
    };

// Get all trips for a specific driver
const getDriverTrips = async (driverId, page = 1, limit = 10) => {
    try {
        const offset = (page - 1) * limit;

        const { count, rows } = await Trip.findAndCountAll({
            include: [{
                model: AmbulanceRequest,
                as: 'request',
                where: { driver_id: driverId },
                include: [{
                    model: Hospital,
                    as: 'destinationHospital',
                    attributes: ['id', 'name', 'phone', 'lat_lng']
                }, {
                    model: User,
                    as: 'requestPatient',
                    attributes: ['id', 'name', 'phoneNumber']
                },{
                    model: Ambulance,
                    as: 'assignedAmbulance',
                    attributes: ['vehicle_number']
                },{
                    model: User,
                    as: 'requestDriver',
                    attributes: ['id', 'name', 'phoneNumber']
                }]
            }],
            order: [['createdAt', 'DESC']],
            limit: limit,
            offset: offset
        });

        const flattenedTrips = rows.map(trip => {
            const request = trip.request;
            const patient = request?.requestPatient;
            const ambulance = request?.assignedAmbulance;
            const driver = request?.requestDriver;
            const hospital = request?.destinationHospital;

            return {
                trip_id: trip.id,
                request_id: request.id,
                status: trip.status,
                created_at: trip.createdAt,
                end_time: trip.end_time,
                hospital_name: hospital?.name || 'Not Assigned',
                hospital_phone: hospital?.phone || 'Not Assigned',
                patient_name: patient?.name || 'Not Assigned',
                patient_phone: patient?.phoneNumber || 'Not Assigned',
                vehicle_number: ambulance?.vehicle_number || 'Not Assigned',
                driver_name: driver?.name || 'Not Assigned',
                driver_phone: driver?.phoneNumber || 'Not Assigned',
                severity: request.severity,
                reason: request.reason,
                pickup_location: `${request.pickup_location_lat}, ${request.pickup_location_long}`,
                dropoff_location: hospital?.lat_lng || 'Not Available'
            };
        });

        return {
            trips: flattenedTrips,
            total: count,
            current_page: page,
            total_pages: Math.ceil(count / limit),
            limit: limit
        };
    } catch (error) {
        console.error("Error fetching driver trips:", error);
        throw error;
    }
};

module.exports = { createRequest, acceptRequest, updateTripStatus, completeTrip, getActiveTripsForDriver, getAllTrips, getPatientTrips, getDriverTrips };
