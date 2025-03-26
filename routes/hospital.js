const express = require('express');
const router = express.Router();
const hospitalService = require('../services/hospitalService');
// const { authenticateToken } = require('../middleware/auth');

// Get all hospitals
router.get('/', async (req, res, next) => {
    try {
        const hospitals = await hospitalService.getHospitals();
        res.json(hospitals);
    } catch (error) {
        next(error);
    }
});

// Get hospital by ID
router.get('/:id', async (req, res, next) => {
    try {
        const hospital = await hospitalService.getHospitalById(req.params.id);
        res.json(hospital);
    } catch (error) {
        next(error);
    }
});

// Create new hospital (protected route)
router.post('/', async (req, res, next) => {
    try {
        const hospital = await hospitalService.createHospital(req.body);
        res.status(201).json(hospital);
    } catch (error) {
        next(error);
    }
});

// Update hospital (protected route)
router.put('/:id', async (req, res, next) => {
    try {
        const hospital = await hospitalService.updateHospital(req.params.id, req.body);
        res.json(hospital);
    } catch (error) {
        next(error);
    }
});

// Delete hospital (protected route)
router.delete('/:id', async (req, res, next) => {
    try {
        const result = await hospitalService.deleteHospital(req.params.id);
        res.json(result);
    } catch (error) {
        next(error);
    }
});

// Get nearest hospital
router.get('/nearest', async (req, res, next) => {
    try {
        const { lat, lng } = req.query;
        
        if (!lat || !lng) {
            return res.status(400).json({ 
                error: 'Missing required parameters: lat and lng' 
            });
        }

        const nearestHospital = await hospitalService.getNearestHospital(
            parseFloat(lat),
            parseFloat(lng)
        );
        res.json(nearestHospital);
    } catch (error) {
        next(error);
    }
});

module.exports = router; 