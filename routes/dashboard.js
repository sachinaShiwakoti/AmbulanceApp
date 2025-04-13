const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard');
const isAuth = require('../middleware/is-auth');

// Get admin dashboard statistics
router.get('/admin', isAuth, dashboardController.getAdminDashboardStats);

router.get('/patient', isAuth, dashboardController.getPatientDashboardStats);

router.get('/driver', isAuth, dashboardController.getDriverDashboardStats);
module.exports = router; 