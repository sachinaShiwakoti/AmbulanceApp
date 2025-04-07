const { Op } = require("sequelize");
const { getIo } = require("../utils/socket"); // Import socket utility

const hospitalService = require("./hospitalService");
const { Ambulance, Hospital , Trip, User, AmbulanceRequest } = require('../models/index');

// 🚀 Create an ambulance request
const createRequest = async (data) => {
    try {
        // Create a new ambulance request
        const newRequest = await AmbulanceRequest.create({
            patient_id: data.patient_id,
            pickup_location_lat: data.pickup_location_lat,
            pickup_location_long: data.pickup_location_long,
            status: 'Pending'
        });

        return newRequest;
    } catch (error) {
        console.error("Error creating request:", error);
        throw new Error("Failed to create request");
    }
};

// 🚑 Accept a request and create a trip
const acceptRequest = async (data) => {
    try {
        const { request_id, driver_id, ambulance_id } = data;
        
        // Update request status
        await AmbulanceRequest.update(
            { status: 'Accepted', driver_id },
            { where: { id: request_id } }
        );
        
        // Create a new trip
        const newTrip = await Trip.create({
            request_id,
            driver_id,
            ambulance_id,
            status: 'Accepted'
        });
        
        return newTrip;
    } catch (error) {
        console.error("Error accepting request:", error);
        throw new Error("Failed to accept request");
    }
};

// 🚗 Update trip status (e.g., "En Route", "Arrived", "Completed")
const updateTripStatus = async (tripId, status) => {
    try {
        const trip = await Trip.findByPk(tripId);
        if (!trip) {
            throw new Error("Trip not found");
        }
        
        await trip.update({ status });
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
                    as: 'request',
                    include: [
                        { model: User, as: 'requestPatient', attributes: ['id', 'name'] },
                        { model: User, as: 'requestDriver', attributes: ['id', 'name'] }
                    ]
                }
            ]
        });
        console.log("Trips", trips.map(trip => trip.toJSON()));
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
            ambulance_request_id: trip.request?.id || null,
            patient_id: trip.request?.requestPatient?.id || null,
            pickup_location_lat: trip.request?.pickup_location_lat || null,
            pickup_location_long: trip.request?.pickup_location_long || null,
            hospital_id: trip.request?.hospital_id || null,
            ambulance_id: trip.request?.ambulance_id || null,
            request_time: trip.request?.request_time || null,
            severity: trip.request?.severity || null,
            reason: trip.request?.reason || null,
            driver_id: trip.request?.driver_id || null,
            patient_name: trip.request?.requestPatient?.name || null,
            driver_name: trip.request?.requestDriver?.name || null
        }));
        console.log("Formatted Trips", formattedTrips);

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
                as: 'request',
                where: { patient_id: patientId },
                include: [{
                    model: Hospital,
                    as: 'destinationHospital',
                    attributes: ['id', 'name', 'phone', 'lat_lng']
                }, {
                    model: User,
                    as: 'requestDriver',
                    attributes: ['id', 'name', 'phoneNumber'],
                    include: [{
                        model: Ambulance,
                        as: 'assignedAmbulance',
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
            const request = trip?.request;
            const driver = request?.requestDriver;
            const ambulance = request?.assignedAmbulance;

            return {
                trip_id: trip.id,
                request_id: request.id,
                status: trip.status,
                created_at: trip.createdAt,
                end_time: trip.end_time,
                hospital_name: request?.destinationHospital?.name,
                hospital_phone: request?.destinationHospital?.phone,
                driver_name: driver?.name || 'Not Assigned',
                driver_phone: driver?.phoneNumber || 'Not Assigned',
                vehicle_number: ambulance?.vehicle_number || 'Not Assigned',
                severity: request.severity,
                reason: request.reason,
                pickup_location: `${request.pickup_location_lat}, ${request.pickup_location_long}`,
                dropoff_location: request?.destinationHospital?.lat_lng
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

const getActiveTrips = async () => {
    try {
        const activeTrips = await Trip.findAll({
            where: {
                status: {
                    [Op.in]: ['Accepted', 'En Route', 'Picked Up'],
                    [Op.notIn]: ['Cancelled', 'Completed']
                }
            },
            include: [
                {
                    model: AmbulanceRequest,
                    as: 'request',
                    include: [
                        {
                            model: User,
                            as: 'requestPatient',
                            attributes: ['id', 'name', 'phoneNumber']
                        },
                        {
                            model: Hospital,
                            as: 'destinationHospital',
                            attributes: ['id', 'name', 'lat_lng', 'phone']
                        }
                    ]
                },
                {
                    model: User,
                    as: 'driver',
                    attributes: ['id', 'name', 'phoneNumber']
                },
                {
                    model: Ambulance,
                    as: 'ambulance',
                    attributes: ['id', 'vehicle_number']
                }
            ]
        });
        
        return activeTrips;
    } catch (error) {
        console.error("Error getting active trips:", error);
        throw new Error("Failed to get active trips");
    }
};

const getTripById = async (tripId) => {
    try {
        const trip = await Trip.findByPk(tripId, {
            include: [
                {
                    model: AmbulanceRequest,
                    as: 'request',
                    include: [
                        {
                            model: User,
                            as: 'requestPatient',
                            attributes: ['id', 'name', 'phoneNumber']
                        },
                        {
                            model: Hospital,
                            as: 'destinationHospital',
                            attributes: ['id', 'name', 'lat_lng', 'phone']
                        }
                    ]
                },
                {
                    model: User,
                    as: 'driver',
                    attributes: ['id', 'name', 'phoneNumber']
                },
                {
                    model: Ambulance,
                    as: 'ambulance',
                    attributes: ['id', 'vehicle_number']
                }
            ]
        });
        
        if (!trip) {
            throw new Error("Trip not found");
        }
        
        return trip;
    } catch (error) {
        console.error("Error getting trip by ID:", error);
        throw new Error("Failed to get trip");
    }
};

const getActiveRequestByPatientId = async (patientId) => {
    try {
        const activeRequest = await AmbulanceRequest.findOne({
            where: {
                patient_id: patientId,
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
        
        return activeRequest;
    } catch (error) {
        console.error("Error getting active request by patient ID:", error);
        throw new Error("Failed to get active request");
    }
};

const getActiveTripByRequestId = async (requestId) => {
    try {
        const activeTrip = await Trip.findOne({
            where: {
                request_id: requestId,
                status: {
                    [Op.in]: ['Accepted', 'En Route', 'Picked Up'],
                    [Op.notIn]: ['Cancelled', 'Completed']
                }
            },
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
        
        return activeTrip;
    } catch (error) {
        console.error("Error getting active trip by request ID:", error);
        throw new Error("Failed to get active trip");
    }
};

module.exports = { createRequest, acceptRequest, updateTripStatus, completeTrip, getActiveTripsForDriver, getAllTrips, getPatientTrips, getDriverTrips, getActiveTrips, getTripById, getActiveRequestByPatientId, getActiveTripByRequestId };
