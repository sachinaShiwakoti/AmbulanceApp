const express = require('express');
const router = express.Router();
const { getProfile, updateProfile, updateProfilePicture } = require('../controllers/driver');
const isAuth = require('../middleware/is-auth');
const driverService = require('../services/driverService');

// Get driver profile
router.get('/profile', isAuth, getProfile);

// Update driver profile
router.patch('/profile', isAuth, updateProfile);

// Update profile picture
router.post('/profile/picture', 
  isAuth, 
  driverService.getUploadMiddleware(),
  updateProfilePicture
);

module.exports = router; 