const express = require("express");
const router = express.Router();
const tripController = require("../controllers/trip");
const isAuth = require('../middleware/is-auth');
const Trip = require('../models/trip');
const AmbulanceRequest = require('../models/ambulanceRequest');
const { Op } = require('sequelize');
const User = require('../models/user');


// Create an ambulance request
router.post("/request", tripController.createRequest);

// Accept an ambulance request (Driver accepts)
router.post("/accept/:requestId", tripController.acceptRequest);

// Start a trip (Driver starts trip)
router.post("/start/:tripId", tripController.startTrip);

// Update trip status (En Route, Arrived, Completed)
router.post("/update-status/:tripId", tripController.updateTripStatus);

// End trip (Mark trip as completed)
router.post("/end/:tripId", tripController.endTrip);

// Get all trips
router.get("/", tripController.getAllTrips);

// Get a single trip by ID
router.get("/:tripId", tripController.getTripById);

// Get all trips for a specific patient
router.get('/patient/:patientId', tripController.getPatientTrips);


router.get('/driver/:driverId', tripController.getDriverTrips);

// Update trip details (severity and reason)
router.put('/:tripId/details', isAuth, async (req, res) => {
    try {
        const { severity, reason } = req.body;
        const trip = await Trip.findOne({
            where: {
                id: req.params.tripId,
                patient_id: req.user.id
            }
        });

        if (!trip) {
            return res.status(404).json({ message: 'Trip not found' });
        }

        await trip.update({
            severity,
            reason
        });

        res.json({ message: 'Trip details updated successfully' });
    } catch (error) {
        console.error('Error updating trip details:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Submit feedback for a trip
router.post('/:tripId/feedback', isAuth, async (req, res) => {
    try {
        const { rating, comment } = req.body;
        const trip = await Trip.findOne({
            where: {
                id: req.params.tripId,
                patient_id: req.user.id,
                status: 'Completed'
            }
        });

        if (!trip) {
            return res.status(404).json({ message: 'Trip not found or not completed' });
        }

        await trip.update({
            rating,
            feedback: comment
        });

        res.json({ message: 'Feedback submitted successfully' });
    } catch (error) {
        console.error('Error submitting feedback:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Get patient's past trips
router.get('/past', isAuth, async (req, res) => {
    try {
        const trips = await Trip.findAll({
            where: {
                patient_id: req.user.id,
                status: 'Completed'
            },
            include: [{
                model: AmbulanceRequest,
                include: [{
                    model: User,
                    as: 'driver',
                    attributes: ['id', 'name', 'phoneNumber']
                }]
            }],
            order: [['completed_at', 'DESC']]
        });

        res.json(trips);
    } catch (error) {
        console.error('Error fetching past trips:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// Cancel a trip
    router.post('/:tripId/cancel', isAuth, async (req, res) => {
    try {
        const trip = await Trip.findOne({
            where: {
                id: req.params.tripId,
                patient_id: req.user.id,
                status: {
                    [Op.in]: ['pending', 'accepted']
                }
            }
        });

        if (!trip) {
            return res.status(404).json({ message: 'Trip not found or cannot be cancelled' });
        }

        await trip.update({
            status: 'Cancelled',
            cancelled_at: new Date(),
            cancelled_by: 'patient'
        });

        // Update ambulance request status
        await AmbulanceRequest.update(
            { status: 'cancelled' },
            { where: { id: trip.request_id } }
        );

        res.json({ message: 'Trip cancelled successfully' });
    } catch (error) {
        console.error('Error cancelling trip:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router;
