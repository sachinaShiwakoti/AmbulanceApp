const express = require("express");
const bcrypt = require("bcryptjs");
const sequelize = require("../utils/database");
const { User, Patient, HospitalStaff, Hospital, Driver } = require("../models/index");
const isAuth = require("../middleware/is-auth");
const userController = require("../controllers/user");
const userService = require('../services/userService');

const router = express.Router();

// Profile routes (most specific)
router.get('/profile', isAuth, userController.getProfile);
router.patch('/profile', isAuth, userController.updateProfile);
router.post('/profile/picture', isAuth, userService.getUploadMiddleware(), userController.uploadProfilePicture);

// Search routes (specific)
router.get('/search-by-phone', isAuth, userController.searchUsersByPhoneNumber);
router.get('/search', isAuth, userController.searchUsers);

// Role-based routes (specific)
router.get('/role/:role', isAuth, userController.getUsersByRole);

// General CRUD routes (most general)
router.get('/', isAuth, userController.getAllUsers);
router.get('/:id', isAuth, userController.getUserById);
router.post('/', isAuth, userController.createUser);
router.put('/:id', isAuth, userController.updateUser);
router.delete('/:id', isAuth, userController.deleteUser);

module.exports = router;
