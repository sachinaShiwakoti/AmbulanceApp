const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patient');
const isAuth = require('../middleware/is-auth');

// Get patient profile
router.get('/profile', isAuth, patientController.getProfile);

// Update patient profile
router.patch('/profile', isAuth, patientController.updateProfile);

// Update profile picture
router.post('/profile/picture', isAuth, patientController.updateProfilePicture);

module.exports = router; 