const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('dotenv').config();
const ms = require('ms');
const { validationResult } = require('express-validator');

const User = require('../models/user');
const Patient = require('../models/patient');
const Driver = require('../models/driver');

const userService = require('../services/userService');
const passwordResetTokenService = require('../services/passwordResetTokenService');
const mailService = require('../services/mailService');
const handleSequelizeError = require('../utils/handleSequelizeError');
const { HTTP401Error, HTTP400Error, HTTP500Error } = require('../errors/httpErrors');

// SIGNUP - Creates a new User and Patient or Driver based on license_number presence
const crypto = require('crypto');

exports.signup = async (req, res, next) => {
    const {
        email,
        password,
        name,
        role,
        status,
        phoneNumber,
        medical_history,
        preferred_language,
        license_number
    } = req.body;

    let transaction;
    try {
        // Check if user already exists
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists!" });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Generate JWT accessToken (expires in 24 hours)
        const accessToken = jwt.sign(
            { email, role },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN }
        );

        // Generate refreshToken (expires in 1 week)
        const refreshToken = jwt.sign(
            { email, role },
            process.env.REFRESH_TOKEN_SECRET,
            { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN }
        );

        // Start transaction
        transaction = await User.sequelize.transaction();

        // Create user record with refresh token
        const user = await User.create({
            email,
            password: hashedPassword,
            name,
            role,
            status,
            phoneNumber,
            accessToken,
            refreshToken // Store refresh token in the database
        }, { transaction });

        let roleSpecificRecord;

        // Create driver or patient based on license number presence
        if (license_number) {
            // Check if license number already exists
            const existingDriver = await Driver.findOne({ where: { license_number } });
            if (existingDriver) {
                await transaction.rollback();
                return res.status(400).json({ message: "Driver with this license number already exists!" });
            }

            // Create driver record
            roleSpecificRecord = await Driver.create({
                id: user.id,
                license_number
            }, { transaction });
        } else {
            // Create patient record
            roleSpecificRecord = await Patient.create({
                id: user.id,
                medical_history,
                preferred_language: preferred_language || 'en'
            }, { transaction });
        }

        // Commit transaction
        await transaction.commit();

        const responseMessage = license_number ? "User and Driver created successfully!" : "User and Patient created successfully!";
        const responseData = {
            message: responseMessage,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                status: user.status,
                phoneNumber: user.phoneNumber
            },
            accessToken,  // Send access token in response
            refreshToken  // Send refresh token in response (store securely)
        };

        // Add role-specific data to response
        if (license_number) {
            responseData.driver = {
                license_number: roleSpecificRecord.license_number
            };
        } else {
            responseData.patient = {
                medical_history: roleSpecificRecord.medical_history,
                preferred_language: roleSpecificRecord.preferred_language
            };
        }

        return res.status(201).json(responseData);
    } catch (error) {
        if (transaction) await transaction.rollback();
        console.error(error);
        return next(error);
    }
};

// LOGIN - Authenticates a user and generates access and refresh tokens
exports.login = async (req, res, next) => {
    // Validate request inputs using express-validator middleware
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        const error = new HTTP400Error('Validation failed.');
        error.data = errors.array();
        return next(error);
    }

    const { email, password } = req.body;

    try {
        const loadedUser = await User.findOne({ where: { email } });
        if (!loadedUser) {
            throw new HTTP401Error('A user with this email could not be found.');
        }

        // Check for active status (modify as needed)
        if (loadedUser.status !== 'active') {
            throw new HTTP401Error('User is inactive.');
        }

        const isEqual = await bcrypt.compare(password, loadedUser.password);
        if (!isEqual) {
            throw new HTTP401Error('Invalid password.');
        }

        // Generate tokens
        const accessToken = jwt.sign(
            {
                id: loadedUser.id.toString(),
                role: loadedUser.role.toString()
            },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN }
        );

        const refreshToken = jwt.sign(
            { id: loadedUser.id.toString() },
            process.env.REFRESH_TOKEN_SECRET,
            { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN }
        );

        // Save refresh token with user record
        loadedUser.refreshToken = refreshToken;
        await loadedUser.save();

        return res
            .status(200)
            .cookie('accessToken', accessToken, {
                httpOnly: false,
                secure: false,
                sameSite: 'Lax',
                maxAge: ms(process.env.ACCESS_TOKEN_EXPIRES_IN)
            })
            .cookie('refreshToken', refreshToken, {
                httpOnly: true,
                secure: false,
                sameSite: 'Lax',
                maxAge: ms(process.env.REFRESH_TOKEN_EXPIRES_IN)
            })
            .json({
                accessToken,
                user: {
                    id: loadedUser.id,
                    name: loadedUser.name,
                    email: loadedUser.email,
                    role: loadedUser.role,
                    phoneNumber: loadedUser.phoneNumber,
                },
                message: "User logged in successfully."
            });

    } catch (error) {
        return next(error);
    }
};

// REFRESH TOKEN - Generates a new access token using a valid refresh token
exports.refreshToken = async (req, res, next) => {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) {
        return next(new HTTP401Error("Invalid refresh token!"));
    }

    try {
        const { id } = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET);
        const fetchedUser = await User.findOne({ where: { id } });
        if (!fetchedUser) {
            throw new HTTP401Error("Invalid user!");
        }

        if (refreshToken !== fetchedUser.refreshToken) {
            throw new HTTP401Error("Invalid refresh token!");
        }

        const accessToken = jwt.sign(
            {
                id: fetchedUser.id.toString(),
                role: fetchedUser.role.toString()
            },
            process.env.ACCESS_TOKEN_SECRET,
            { expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN }
        );

        return res
            .status(200)
            .cookie('accessToken', accessToken, {
                httpOnly: false,
                secure: false,
                sameSite: 'Lax',
                maxAge: ms(process.env.ACCESS_TOKEN_EXPIRES_IN)
            })
            .json({
                user: {
                    id: fetchedUser.id,
                    name: fetchedUser.name,
                    email: fetchedUser.email,
                    role: fetchedUser.role,
                    phoneNumber: fetchedUser.phoneNumber
                },
                message: "User access token refreshed."
            });

    } catch (error) {
        return next(error);
    }
};

// ME - Returns the authenticated user's info
exports.me = async (req, res, next) => {
    try {
        const fetchedUser = await User.findByPk(req.id, {
            attributes: ['id', 'status', 'name', 'email', 'phoneNumber', 'role', 'profile_picture']

        });
        if (!fetchedUser) {
            const error = new HTTP400Error("User not found");
            error.statusCode = 404;
            return next(error);
        }
        return res.status(200).json({
            user: fetchedUser,
            message: `Fetched user id ${req.id}`
        });
    } catch (error) {
        return next(error);
    }
};

// REQUEST PASSWORD RESET - Sends a password reset email with a new token
exports.requestPasswordReset = async (req, res, next) => {
    const { id, email } = req.body;
    if (!id && !email) {
        return next(new HTTP400Error("User id or email is required"));
    }

    try {
        let user;
        if (id) {
            user = await userService.getUser(id);
        } else if (email) {
            user = await userService.getUserByEmail(email);
        }

        // Create a new token. Any old valid tokens will be deleted as part of the service logic.
        const resetToken = await passwordResetTokenService.createPasswordResetToken(user.id);
        if (!resetToken) {
            throw new HTTP500Error('Failed to generate password reset token');
        }

        // Send the reset email
        await mailService.sendPasswordResetEmail(user.id, 'resetPassword', user.email, resetToken.token);

        console.log('Password reset email sent.');
        return res.status(200).json({
            message: 'Password reset email sent.'
        });

    } catch (error) {
        return next(error);
    }
};

// VERIFY RESET PASSWORD TOKEN - Checks if a password reset token is valid
exports.verifyResetPasswordToken = async (req, res, next) => {
    const resetPasswordToken = req.params.resetPasswordToken;
    try {
        const resetToken = await passwordResetTokenService.verifyPasswordResetToken(resetPasswordToken);
        if (!resetToken) {
            throw new HTTP401Error('Invalid token');
        }
        return res.status(200).json({ message: 'Token verified' });
    } catch (error) {
        return next(error);
    }
};

// RESET PASSWORD - Resets the user password using a valid reset token
exports.resetPassword = async (req, res, next) => {
    const resetPasswordToken = req.params.resetPasswordToken;
    const newPassword = req.body.newPassword;
    try {
        await passwordResetTokenService.resetPasswordWithTransaction(resetPasswordToken, newPassword);
        return res.status(200).json({ message: 'Password reset successfully' });
    } catch (error) {
        return next(error);
    }
};

// Logout user
exports.logout = async (req, res) => {
    try {
        // Clear both access and refresh token cookies
        res.clearCookie('accessToken', {
            httpOnly: false,
            secure: false,
            sameSite: 'Lax',
            path: '/'
        });

        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: false,
            sameSite: 'Lax',
            path: '/'
        });

        res.status(200).json({
            status: "success",
            message: "Logged out successfully"
        });
    } catch (error) {
        console.error("Logout error:", error);
        res.status(500).json({
            status: "error",
            message: "Error during logout"
        });
    }
};
