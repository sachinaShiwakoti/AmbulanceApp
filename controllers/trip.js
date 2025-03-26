const tripService = require("../services/tripService");

// 🚀 Create an ambulance request
const createRequest = async (req, res) => {
    try {
        const { patient_id, pickup_lat, pickup_long, hospital_id, severity, reason } = req.body;
        const request = await tripService.createRequest({ patient_id, pickup_lat, pickup_long, hospital_id, severity, reason });
        return res.status(201).json(request); // Created
    } catch (error) {
        console.error("Error creating request:", error);
        return res.status(500).json({ message: "Failed to create request. Please try again." });
    }
};

// 🚑 Accept an ambulance request
const acceptRequest = async (req, res) => {
    try {
        const { request_id, driver_id, ambulance_id } = req.body;
        const trip = await tripService.acceptRequest({ request_id, driver_id, ambulance_id });
        return res.status(200).json(trip); // OK
    } catch (error) {
        console.error("Error accepting request:", error);
        return res.status(500).json({ message: "Failed to accept request. Please try again." });
    }
};

// 🚗 Start the trip (Driver starts trip)
const startTrip = async (req, res) => {
    try {
        const { tripId } = req.params;
        const trip = await tripService.startTrip(tripId);
        return res.status(200).json(trip); // OK
    } catch (error) {
        console.error("Error starting trip:", error);
        return res.status(500).json({ message: "Failed to start trip. Please try again." });
    }
};

// 🚗 Update trip status
const updateTripStatus = async (req, res) => {
    try {
        const { tripId } = req.params;
        const { newStatus } = req.body;
        const trip = await tripService.updateTripStatus(tripId, newStatus);
        return res.status(200).json(trip); // OK
    } catch (error) {
        console.error("Error updating trip status:", error);
        return res.status(400).json({ message: "Invalid status update. Please check the status value." });
    }
};

// ✅ Complete a trip (End trip and mark as completed)
const endTrip = async (req, res) => {
    try {
        const { tripId } = req.params;
        const { end_lat, end_long } = req.body;
        const trip = await tripService.endTrip(tripId, end_lat, end_long);
        return res.status(200).json(trip); // OK
    } catch (error) {
        console.error("Error completing trip:", error);
        return res.status(500).json({ message: "Failed to complete the trip. Please try again." });
    }
};

// 🏥 Get all trips
const getAllTrips = async (req, res) => {
    try {
        const trips = await tripService.getAllTrips();
        return res.status(200).json(trips); // OK
    } catch (error) {
        console.error("Error fetching trips:", error);
        return res.status(500).json({ message: "Failed to fetch trips. Please try again." });
    }
};

// 🏥 Get a single trip by ID
const getTripById = async (req, res) => {
    try {
        const { tripId } = req.params;
        const trip = await tripService.getTripById(tripId);
        return res.status(200).json(trip); // OK
    } catch (error) {
        console.error("Error fetching trip by ID:", error);
        return res.status(500).json({ message: "Failed to fetch trip details. Please try again." });
    }
};

// Get all trips for a specific patient
const getPatientTrips = async (req, res) => {
    try {
        const { patientId } = req.params;
        const { page = 1, limit = 10 } = req.query;

        const result = await tripService.getPatientTrips(patientId, parseInt(page), parseInt(limit));
        
        res.status(200).json({
            status: "success",
            data: result
        });
    } catch (error) {
        console.error("Error fetching patient trips:", error);
        res.status(500).json({
            status: "error",
            message: "Failed to fetch patient trips"
        });
    }
};

// Get all trips for a specific driver
const getDriverTrips = async (req, res) => {
    try {
        const { driverId } = req.params;
        const { page = 1, limit = 10 } = req.query;

        const result = await tripService.getDriverTrips(driverId, parseInt(page), parseInt(limit));

        res.status(200).json({
            status: "success",  
            data: result
        });
    } catch (error) {
        console.error("Error fetching driver trips:", error);
        res.status(500).json({
            status: "error",
            message: "Failed to fetch driver trips"
        });
    }
};



module.exports = { createRequest, acceptRequest, startTrip, updateTripStatus, endTrip, getAllTrips, getTripById, getPatientTrips, getDriverTrips };
