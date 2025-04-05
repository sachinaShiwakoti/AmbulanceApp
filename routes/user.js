const express = require("express");
const bcrypt = require("bcryptjs");
const sequelize = require("../utils/database");
const { User, Patient, HospitalStaff, Hospital, Driver } = require("../models/index");

const router = express.Router();


// Get all users
router.get("/", async (req, res) => {
    try {
        const users = await User.findAll({
            attributes: { exclude: ['password', 'accessToken', 'refreshToken', 'resetToken'] },
            include: [
                { model: HospitalStaff, as: 'hospitalStaffProfile', include: [{ model: Hospital, as: 'hospital' }] },
                { model: Patient, as: 'patientProfile' },
                { model: Driver, as: 'driverProfile' }
            ]
        });
        res.status(200).json(users);
    } catch (error) {
        console.error("Error fetching users:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Get users by role
router.get("/role/:role", async (req, res) => {
    try {
        const { role } = req.params;
        const users = await User.findAll({
            attributes: { exclude: ['password', 'accessToken', 'refreshToken', 'resetToken'] },
            include: [
                { model: HospitalStaff, as: 'hospitalStaffProfile', include: [{ model: Hospital, as: 'hospital' }] },
                { model: Patient, as: 'patientProfile' },
                { model: Driver, as: 'driverProfile' }
            ],
            where: { role }
        });
        res.status(200).json(users);
    } catch (error) {
        console.error("Error fetching users by role:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Get user by ID
router.get("/:id", async (req, res) => {
    const { id } = req.params;
    try {
        const user = await User.findByPk(id, {
            attributes: { exclude: ['password', 'accessToken', 'refreshToken', 'resetToken'] },
            include: [
                { model: HospitalStaff, as: 'hospitalStaffProfile', include: [{ model: Hospital, as: 'hospital' }] },
                { model: Patient, as: 'patientProfile' },
                { model: Driver, as: 'driverProfile' }
            ]
        });
        if (!user) {
            return res.status(404).json({ message: "User not found!" });
        }
        res.status(200).json(user);
    } catch (error) {
        console.error("Error fetching user:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});
// Create User Route (Only for Admins to create other users)
router.post("/", async (req, res) => {
    const { 
        email, 
        password, 
        name, 
        role, 
        phoneNumber, 
        status, 
        hospitalId, 
        hospitalRole, 
        medical_history, 
        preferred_language,
        // Driver specific fields
        vehicle_number,
        vehicle_type,
        license_number,
        experience_years
    } = req.body;

    const transaction = await sequelize.transaction();

    try {
        // Check if user already exists
        const existingUser = await User.findOne({ where: { email }, transaction });
        if (existingUser) {
            await transaction.rollback();
            return res.status(400).json({ message: "User already exists!" });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash("password", 12);

        // Create user
        const user = await User.create({
            email,
            password: hashedPassword,
            name,
            role,
            status,
            phoneNumber
        }, { transaction });

        // Handle Hospital Staff role
        if (role.toUpperCase() === 'HOSPITAL STAFF') {
            if (!hospitalId || !hospitalRole) {
                await transaction.rollback();
                return res.status(400).json({ message: "Hospital ID and role are required for hospital staff!" });
            }

            // Check if hospital exists
            const hospital = await Hospital.findByPk(hospitalId, { transaction });
            if (!hospital) {
                await transaction.rollback();
                return res.status(404).json({ message: "Hospital not found!" });
            }

            // Create hospital staff entry
            await HospitalStaff.create({
                id: user.id,
                hospital_id: hospitalId,
                role: hospitalRole
            }, { transaction });
        }

        // Handle Patient role
        if (role.toUpperCase() === 'PATIENT') {
            if (!medical_history || !preferred_language) {
                await transaction.rollback();
                return res.status(400).json({ message: "Medical record and preferred language are required for patients!" });
            }

            // Create patient-specific information
            await Patient.create({
                id: user.id,
                medical_history,
                preferred_language
            }, { transaction });
        }

        // Handle Driver role
        if (role.toUpperCase() === 'DRIVER') {
            if (!vehicle_number || !vehicle_type || !license_number || !experience_years) {
                await transaction.rollback();
                return res.status(400).json({ message: "Vehicle number, vehicle type, license number, and experience years are required for drivers!" });
            }

            // Create driver-specific information
            await Driver.create({
                id: user.id,
                vehicle_number,
                vehicle_type,
                license_number,
                experience_years
            }, { transaction });
        }

        await transaction.commit();
        res.status(201).json({ message: `${role} created successfully!`, user });

    } catch (error) {
        await transaction.rollback();
        console.error("Error in user creation:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Update User Route (Allow updates for both Hospital Staff and Patient)
router.put("/:id", async (req, res) => {
    const { id } = req.params;
    const { 
        email, 
        password, 
        name, 
        role, 
        phoneNumber, 
        status, 
        hospitalId, 
        hospitalRole, 
        medical_history, 
        preferred_language,
        // Driver specific fields
        vehicle_number,
        vehicle_type,
        license_number,
        experience_years
    } = req.body;

    const transaction = await sequelize.transaction();

    try {
        // Check if user exists
        const user = await User.findByPk(id, { transaction });
        if (!user) {
            await transaction.rollback();
            return res.status(404).json({ message: "User not found!" });
        }

        // Hash new password if provided
        if (password) {
            const hashedPassword = await bcrypt.hash(password, 12);
            user.password = hashedPassword;
        }

        // Update user data
        user.email = email || user.email;
        user.name = name || user.name;
        user.role = role || user.role;
        user.status = status || user.status;
        user.phoneNumber = phoneNumber || user.phoneNumber;

        await user.save({ transaction });

        // Handle Hospital Staff role update
        if (role.toUpperCase() === 'HOSPITAL STAFF') {
            if (!hospitalId || !hospitalRole) {
                await transaction.rollback();
                return res.status(400).json({ message: "Hospital ID and role are required for hospital staff!" });
            }

            // Check if hospital exists
            const hospital = await Hospital.findByPk(hospitalId, { transaction });
            if (!hospital) {
                await transaction.rollback();
                return res.status(404).json({ message: "Hospital not found!" });
            }

            // Update hospital staff entry
            const hospitalStaff = await HospitalStaff.findOne({ where: { id: user.id }, transaction });
            if (hospitalStaff) {
                hospitalStaff.hospital_id = hospitalId;
                hospitalStaff.role = hospitalRole;
                await hospitalStaff.save({ transaction });
            }
        }

        // Handle Patient role update
        if (role.toUpperCase() === 'PATIENT') {
            if (!medical_history || !preferred_language) {
                await transaction.rollback();
                return res.status(400).json({ message: "Medical record and preferred language are required for patients!" });
            }

            // Check if patient entry exists and update it
            const patient = await Patient.findOne({ where: { id: user.id }, transaction });
            if (patient) {
                patient.medical_history = medical_history;
                patient.preferred_language = preferred_language;
                await patient.save({ transaction });
            } else {
                // If patient doesn't exist, create a new entry
                await Patient.create({
                    id: user.id,
                    medical_history,
                    preferred_language
                }, { transaction });
            }
        }

        // Handle Driver role update
        if (role.toUpperCase() === 'DRIVER') {
            if (!vehicle_number || !vehicle_type || !license_number || !experience_years) {
                await transaction.rollback();
                return res.status(400).json({ message: "Vehicle number, vehicle type, license number, and experience years are required for drivers!" });
            }

            // Check if driver entry exists and update it
            const driver = await Driver.findOne({ where: { id: user.id }, transaction });
            if (driver) {
                driver.vehicle_number = vehicle_number;
                driver.vehicle_type = vehicle_type;
                driver.license_number = license_number;
                driver.experience_years = experience_years;
                await driver.save({ transaction });
            } else {
                // If driver doesn't exist, create a new entry
                await Driver.create({
                    id: user.id,
                    vehicle_number,
                    vehicle_type,
                    license_number,
                    experience_years
                }, { transaction });
            }
        }

        await transaction.commit();
        res.status(200).json({ message: `User updated successfully!`, user });

    } catch (error) {
        await transaction.rollback();
        console.error("Error in user update:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Delete User
router.delete("/:id", async (req, res) => {
    const { id } = req.params;

    try {
        const user = await User.findByPk(id);
        if (!user) {
            return res.status(404).json({ message: "User not found!" });
        }

        await user.destroy();
        res.status(200).json({ message: "User deleted successfully!" });
    } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

// Search Users by name, email, or phone number
router.get("/search", async (req, res) => {
    const { searchTerm } = req.query;

    if (!searchTerm) {
        return res.status(400).json({ message: "Search term is required." });
    }

    try {
        const users = await User.findAll({
            where: {
                [sequelize.Op.or]: [
                    { name: { [sequelize.Op.iLike]: `%${searchTerm}%` } },
                    { email: { [sequelize.Op.iLike]: `%${searchTerm}%` } },
                    { phoneNumber: { [sequelize.Op.iLike]: `%${searchTerm}%` } }
                ]
            },
            attributes: { exclude: ['password', 'accessToken', 'refreshToken', 'resetToken'] },
            include: [
                { model: HospitalStaff, as: 'hospitalStaffProfile', include: [{ model: Hospital, as: 'hospital' }] },
                { model: Patient, as: 'patientProfile' },
                { model: Driver, as: 'driverProfile' }
            ]
        });

        if (users.length === 0) {
            return res.status(404).json({ message: "No users found!" });
        }

        res.status(200).json(users);
    } catch (error) {
        console.error("Error searching users:", error);
        res.status(500).json({ message: "Internal server error." });
    }
});

module.exports = router;
