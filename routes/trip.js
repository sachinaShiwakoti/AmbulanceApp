const express = require("express");
const router = express.Router();
const tripController = require("../controllers/trip");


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

module.exports = router;
