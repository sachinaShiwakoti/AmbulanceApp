const express = require('express');
const User = require('../models/user');
const bcrypt = require('bcryptjs');
const Patient = require('../models/patient');
const router = express.Router();
const { body } = require("express-validator");

const handleSequelizeError = require('../utils/handleSequelizeError');
const authController = require('../controllers/auth');
const isAuth = require('../middleware/is-auth');
const sequelize = require('../utils/database');


router.post('/login', authController.login);


// Only Patient Can SignUp
router.post('/signup', authController.signup);
// router.post("/signup", async (req, res) => {
//     const { email, password, name, role, status, phoneNumber, medical_history, preferred_language } = req.body;

//     const transaction = await sequelize.transaction();
//     try {

//         const existingUser = await User.findOne({ where: { email: email } });
//         if (existingUser) {
//             return res.status(400).json({ message: "User already exists!" });
//         }

//         const hashedPassword = await bcrypt.hash(password, 12);


//         const user = await User.create({
//             email,
//             password: hashedPassword,
//             name,
//             role,
//             status,
//             phoneNumber
//         }, { transaction });

//         const patient = await Patient.create({
//             id: user.id,
//             medical_history: medical_history,
//             preferred_language: preferred_language || 'en'
//         }, { transaction });


//         await transaction.commit();

//         res.status(201).json({
//             message: "User and Patient created successfully!",
//             user,
//             patient
//         });

//     } catch (error) {
//         console.log(error);
//         await transaction.rollback();
//         handleSequelizeError(error);
//     }
// });



router.post('/refresh-token', authController.refreshToken);

router.post('/request-password-reset', authController.requestPasswordReset);

// verify reset password token
router.get('/verify-password-reset-token/:resetPasswordToken', authController.verifyResetPasswordToken);

router.post('/reset-password/:resetPasswordToken', authController.resetPassword);

router.get('/me', isAuth, authController.me); // get user info

// Logout route
router.post("/logout", isAuth, authController.logout);

module.exports = router;

// router.post('/logout', (req, res, next) => {
//     res.status(200).json({
//         message: 'Logout successful'
//     });
// });