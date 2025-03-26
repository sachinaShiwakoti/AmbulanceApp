const { Op } = require("sequelize");
const { PasswordResetToken } = require("../models/passwordresettoken");
const crypto = require('crypto');
const userService = require('./userService');
const sequelize = require("../utils/database");
const { HTTP409Error, HTTP429Error } = require("../errors/httpErrors");

// Create a new password reset token
// When a token is created, delete any existing valid, unused tokens for that user
exports.createPasswordResetToken = async (userId) => {
    // Ensure the user exists
    await userService.getUser(userId);

    // Delete any existing valid tokens for this user
    await PasswordResetToken.destroy({
        where: {
            userId: userId,
            isUsed: false,
            isValid: true,
        },
    });

    // Generate new token
    const token = crypto.randomBytes(32).toString('hex');

    // Create a new password reset token without expiry logic
    const resetToken = await PasswordResetToken.create({
        userId: userId,
        token: token,
        isValid: true, // Token is valid upon creation
        isUsed: false, // Token is not yet used
    });

    return resetToken;
};

// Verify the password reset token (no expiry logic is applied)
exports.verifyPasswordResetToken = async (token) => {
    const resetToken = await PasswordResetToken.findOne({
        where: {
            token: token,
            isUsed: false, // Token must not be used
            isValid: true, // Token must be valid
        },
    });

    console.log(token);
    console.log(resetToken);

    if (!resetToken) {
        throw new Error('Invalid token');
    }

    return resetToken; // Returns the token record, which includes the userId
};

// Invalidate the password reset token after use or if needed
exports.invalidatePasswordResetToken = async (token) => {
    const resetToken = await PasswordResetToken.findOne({
        where: {
            token: token,
            isUsed: false,
            isValid: true,
        },
    });

    if (!resetToken) {
        throw new Error('Invalid token');
    }

    // Invalidate the token
    resetToken.isValid = false;
    await resetToken.save();

    return resetToken;
};

// Reset the password using a token and mark the token as used within a transaction
exports.resetPasswordWithTransaction = async (token, newPassword) => {
    const transaction = await sequelize.transaction();

    try {
        const resetToken = await PasswordResetToken.findOne({
            where: {
                token: token,
                isUsed: false,
                isValid: true,
            },
            transaction,
        });

        if (!resetToken) {
            throw new Error("Invalid token");
        }

        await userService.updatePassword(resetToken.userId, newPassword, transaction);

        resetToken.isValid = false;
        resetToken.isUsed = true;
        await resetToken.save({ transaction });

        await transaction.commit();

    } catch (error) {
        await transaction.rollback();
        throw error;
    }
};
