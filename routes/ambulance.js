const express = require("express");
const router = express.Router();
const Ambulance = require("../models/ambulance");
const User = require("../models/user");

// Get all ambulances
router.get("/", async (req, res) => {
    try {
        const ambulances = await Ambulance.findAll({
            include: [{ model: User, as: "ambulanceDriver", attributes: ["id", "name", "email", "phoneNumber"] }]
        });

        const formattedAmbulances = ambulances.map(ambulance => ({
            id: ambulance.id,
            vehicle_number: ambulance.vehicle_number,
            driver_id: ambulance.driver_id,
            driver_name: ambulance.ambulanceDriver?.name || null,
            driver_email: ambulance.ambulanceDriver?.email || null,
            driver_phone: ambulance.ambulanceDriver?.phoneNumber || null,
            availability_status: ambulance.availability_status,
            last_location_lat: ambulance.last_location_lat,
            last_location_long: ambulance.last_location_long
        }));

        res.status(200).json(formattedAmbulances);
    } catch (error) {
        console.error("Error fetching ambulances:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Get a single ambulance by ID
router.get("/:id", async (req, res) => {
    try {
        const ambulance = await Ambulance.findByPk(req.params.id, {
            include: [{ model: User, as: "driver", attributes: ["id", "name", "email", "phoneNumber"] }]
        });

        if (!ambulance) return res.status(404).json({ message: "Ambulance not found!" });

        res.status(200).json({
            id: ambulance.id,
            vehicle_number: ambulance.vehicle_number,
            driver_id: ambulance.driver_id,
            driver_name: ambulance.driver?.name || null,
            driver_email: ambulance.driver?.email || null,
            driver_phone: ambulance.driver?.phoneNumber || null,
            availability_status: ambulance.availability_status,
            last_location_lat: ambulance.last_location_lat,
            last_location_long: ambulance.last_location_long
        });
    } catch (error) {
        console.error("Error fetching ambulance:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Create an ambulance
router.post("/", async (req, res) => {
    try {
        const { vehicle_number, driver_id, availability_status, last_location_lat, last_location_long } = req.body;

        // Validate driver
        const user = await User.findByPk(driver_id);
        if (!user || user.role !== "driver") {
            return res.status(400).json({ error: "Driver must have role 'driver'" });
        }

        // also check if the driver is already assigned to another ambulance
        const existingAmbulance = await Ambulance.findOne({ where: { driver_id } });
        if (existingAmbulance) {
            return res.status(400).json({ error: "Driver is already assigned to another ambulance" });
        }


        const ambulance = await Ambulance.create({ vehicle_number, driver_id, availability_status, last_location_lat, last_location_long });
        res.status(201).json({ message: "Ambulance created successfully", ambulance });
    } catch (error) {
        console.error("Error creating ambulance:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Update an ambulance
router.put("/:id", async (req, res) => {
    try {
        const { vehicle_number, driver_id, availability_status } = req.body;

        const ambulance = await Ambulance.findByPk(req.params.id);
        if (!ambulance) return res.status(404).json({ message: "Ambulance not found!" });

        if (driver_id) {
            const user = await User.findByPk(driver_id);
            if (!user || user.role !== "driver") {
                return res.status(400).json({ error: "Driver must have role 'driver'" });
            }
        }

        await ambulance.update({ vehicle_number, driver_id, availability_status });
        res.status(200).json({ message: "Ambulance updated successfully", ambulance });
    } catch (error) {
        console.error("Error updating ambulance:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Update ambulance location (PATCH)
router.patch("/:id/location", async (req, res) => {
    try {
        const { last_location_lat, last_location_long } = req.body;

        const ambulance = await Ambulance.findByPk(req.params.id);
        if (!ambulance) return res.status(404).json({ message: "Ambulance not found!" });

        await ambulance.update({ last_location_lat, last_location_long });
        res.status(200).json({ message: "Location updated successfully", ambulance });
    } catch (error) {
        console.error("Error updating location:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Delete an ambulance
router.delete("/:id", async (req, res) => {
    try {
        const ambulance = await Ambulance.findByPk(req.params.id);
        if (!ambulance) return res.status(404).json({ message: "Ambulance not found!" });

        await ambulance.destroy();
        res.status(200).json({ message: "Ambulance deleted successfully" });
    } catch (error) {
        console.error("Error deleting ambulance:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

module.exports = router;
