const { HospitalStaff, Patient, User } = require('../models/index');
const { Op } = require('sequelize');

const bcrypt = require('bcryptjs');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

// Configure storage
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/profile_pictures/');
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

// File filter
const fileFilter = (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
        cb(null, true);
    } else {
        cb(new Error('Not an image! Please upload an image.'), false);
    }
};

const userService = {
    getUploadMiddleware: () => {
        return multer({
            storage: storage,
            fileFilter: fileFilter,
            limits: {
                fileSize: 5 * 1024 * 1024 // 5MB limit
            }
        }).single('profile_picture');
    },

    getUser: async (id) => {
        const user = await User.findByPk(id, {
            include: [
                { model: Patient, as: 'patientProfile' },
                { model: HospitalStaff, as: 'hospitalStaffProfile' }
            ]
        });

        if (!user) {
            throw new Error("User not found");
        }

        return user;
    },

    getUserByEmail: async (email) => {
        const user = await User.findOne({ where: { email } });
        if (!user) {
            throw new Error('User not found');
        }
        return user;
    },

    updatePassword: async (userId, newPassword, transaction) => {
        // use bcrypt to hash the new password
        const hashedPassword = await bcrypt.hash(newPassword, 12);
        await User.update({ password: hashedPassword }, { where: { id: userId }, transaction });
    },

    // Add this method to search users by phone number
    searchUsersByPhoneNumber: async (phoneNumber) => {
        try {
            const users = await User.findAll({
                where: {
                    phoneNumber: {
                        [Op.like]: `%${phoneNumber}%`
                    }
                    ,
                    role: 'patient'
                },
                attributes: ['id', 'name', 'email', 'phoneNumber', 'role']
            });
            return users;
        } catch (error) {
            console.error('Error searching users by phone number:', error);
            throw error;
        }
    }
};

module.exports = userService;
