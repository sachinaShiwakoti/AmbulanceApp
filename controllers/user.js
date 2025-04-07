const { Op } = require('sequelize');
const { User, HospitalStaff, Hospital, Patient, Driver } = require('../models');
const userService = require('../services/userService');
const sequelize = require('../utils/database');
const bcrypt = require('bcryptjs');

// Add this controller method
exports.searchUsersByPhoneNumber = async (req, res) => {
  try {
    console.log("Searching for users by phone number");
    const { phoneNumber } = req.query;
    
    if (!phoneNumber) {
      return res.status(400).json({ error: 'Phone number is required' });
    }
    
    const users = await userService.searchUsersByPhoneNumber(phoneNumber);
    res.json(users);
  } catch (error) {
    console.error('Error in searchUsersByPhoneNumber controller:', error);
    res.status(500).json({ error: error.message });
  }
}; 

exports.getProfile = async (req, res) => {
  try {
      const user = await User.findByPk(req.id, {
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
      console.error("Error fetching profile:", error);
      res.status(500).json({ message: "Internal server error." });
  }
},

// Update current user's profile
exports.updateProfile = async (req, res) => {
  const { name, phoneNumber } = req.body;
  const transaction = await sequelize.transaction();

  try {
      const user = await User.findByPk(req.id, { transaction });
      if (!user) {
          await transaction.rollback();
          return res.status(404).json({ message: "User not found!" });
      }

      // Update basic user info
      user.name = name || user.name;
      user.phoneNumber = phoneNumber || user.phoneNumber;
      await user.save({ transaction });

      // Update role-specific information
      if (user.role === 'HOSPITAL_STAFF' && req.body.staff_role) {
          const hospitalStaff = await HospitalStaff.findOne({ where: { id: user.id }, transaction });
          if (hospitalStaff) {
              hospitalStaff.staff_role = req.body.staff_role;
              await hospitalStaff.save({ transaction });
          }
      }

      await transaction.commit();
      res.status(200).json({ message: "Profile updated successfully!", user });
  } catch (error) {
      await transaction.rollback();
      console.error("Error updating profile:", error);
      res.status(500).json({ message: "Internal server error." });
  }
},

// Upload profile picture
exports.uploadProfilePicture = async (req, res) => {
  try {
      if (!req.file) {
          return res.status(400).json({ message: "No file uploaded!" });
      }

      const user = await User.findByPk(req.id);
      if (!user) {
          return res.status(404).json({ message: "User not found!" });
      }

      user.profile_picture = req.file.path;
      await user.save();

      res.status(200).json({ message: "Profile picture uploaded successfully!", profile_picture: req.file.path });
  } catch (error) {
      console.error("Error uploading profile picture:", error);
      res.status(500).json({ message: "Internal server error." });
  }
},

// Search users
exports.searchUsers = async (req, res) => {
  const { searchTerm } = req.query;

  if (!searchTerm) {
      return res.status(400).json({ message: "Search term is required." });
  }

  try {
      const users = await User.findAll({
          where: {
              [sequelize.Op.or]: [
                  { name: { [Op.like]: `%${searchTerm}%` } },
                  { email: { [Op.like]: `%${searchTerm}%` } },
                  { phoneNumber: { [Op.like]: `%${searchTerm}%` } }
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
},

// Search users by phone number
exports.searchUsersByPhoneNumber = async (req, res) => {
  const { phoneNumber } = req.query;

  if (!phoneNumber) {
      return res.status(400).json({ message: "Phone number is required." });
  }

  try {
      const users = await User.findAll({
          where: {
              phoneNumber: { [Op.like]: `%${phoneNumber}%` }
          },
          attributes: { exclude: ['password', 'accessToken', 'refreshToken', 'resetToken'] },
          include: [
              { model: HospitalStaff, as: 'hospitalStaffProfile', include: [{ model: Hospital, as: 'hospital' }] },
              { model: Patient, as: 'patientProfile' },
              { model: Driver, as: 'driverProfile' }
          ]
      });

      if (users.length === 0) {
          return res.status(404).json({ message: "No users found with this phone number!" });
      }

      res.status(200).json(users);
  } catch (error) {
      console.error("Error searching users by phone number:", error);
      res.status(500).json({ message: "Internal server error." });
  }
},

// Get users by role
exports.getUsersByRole = async (req, res) => {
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
},

// Get all users
exports.getAllUsers = async (req, res) => {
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
},

// Get user by ID
exports.getUserById = async (req, res) => {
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
},

// Create user
exports.createUser = async (req, res) => {
  const { 
      email, 
      password, 
      name, 
      role, 
      phoneNumber, 
      status,     
      medical_history, 
      license_number,
      staff_role,
      hospital_id,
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
      const hashedPassword = await bcrypt.hash(password || "password", 12);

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
      if (role.toUpperCase() === 'HOSPITAL_STAFF') {
          if (!staff_role || !hospital_id) {
              await transaction.rollback();
              return res.status(400).json({ message: "Hospital ID and role are required for hospital staff!" });
          }

          // Check if hospital exists
          const hospital = await Hospital.findByPk(hospital_id, { transaction });
          if (!hospital) {
              await transaction.rollback();
              return res.status(404).json({ message: "Hospital not found!" });
          }

          // Create hospital staff entry
          await HospitalStaff.create({
              id: user.id,
              hospital_id: hospital_id,
              staff_role: staff_role
          }, { transaction });
      }

      // Handle Patient role
      if (role.toUpperCase() === 'PATIENT') {
          if (!medical_history) {
              await transaction.rollback();
              return res.status(400).json({ message: "Medical record is required for patients!" });
          }

          // Create patient-specific information
          await Patient.create({
              id: user.id,
              medical_history,
          }, { transaction });
      }

      // Handle Driver role
      if (role.toUpperCase() === 'DRIVER') {
          if (!license_number) {
              await transaction.rollback();
              return res.status(400).json({ message: "License number is required for drivers!" });
          }

          // Create driver-specific information
          await Driver.create({
              id: user.id,
              license_number,
          }, { transaction });
      }

      await transaction.commit();
      res.status(201).json({ message: `${role} created successfully!`, user });

  } catch (error) {
      await transaction.rollback();
      console.error("Error in user creation:", error);
      res.status(500).json({ message: "Internal server error." });
  }
},

// Update user
exports.updateUser = async (req, res) => {
  const { id } = req.params;
  const { 
      email, 
      password, 
      name, 
      role, 
      phoneNumber, 
      status, 
      medical_history, 
      license_number,
      staff_role,
      hospital_id,
  } = req.body;

  const transaction = await sequelize.transaction();

  try {
      const user = await User.findByPk(id, { transaction });
      if (!user) {
          await transaction.rollback();
          return res.status(404).json({ message: "User not found!" });
      }

      if (password) {
          const hashedPassword = await bcrypt.hash(password, 12);
          user.password = hashedPassword;
      }

      user.email = email || user.email;
      user.name = name || user.name;
      user.role = role || user.role;
      user.status = status || user.status;
      user.phoneNumber = phoneNumber || user.phoneNumber;

      await user.save({ transaction });

      if (role.toUpperCase() === 'HOSPITAL_STAFF') {
          if (!staff_role || !hospital_id) {
              await transaction.rollback();
              return res.status(400).json({ message: "Hospital ID and role are required for hospital staff!" });
          }

          const hospital = await Hospital.findByPk(hospital_id, { transaction });
          if (!hospital) {
              await transaction.rollback();
              return res.status(404).json({ message: "Hospital not found!" });
          }

          const hospitalStaff = await HospitalStaff.findOne({ where: { id: user.id }, transaction });
          if (hospitalStaff) {
              hospitalStaff.hospital_id = hospital_id;
              hospitalStaff.staff_role = staff_role;
              await hospitalStaff.save({ transaction });
          }
      }

      if (role.toUpperCase() === 'PATIENT') {
          if (!medical_history) {
              await transaction.rollback();
              return res.status(400).json({ message: "Medical record is required for patients!" });
          }

          const patient = await Patient.findOne({ where: { id: user.id }, transaction });
          if (patient) {
              patient.medical_history = medical_history;
              await patient.save({ transaction });
          } else {
              await Patient.create({
                  id: user.id,
                  medical_history,
              }, { transaction });
          }
      }

      if (role.toUpperCase() === 'DRIVER') {
          if (!license_number) {
              await transaction.rollback();
              return res.status(400).json({ message: "License number is required for drivers!" });
          }

          const driver = await Driver.findOne({ where: { id: user.id }, transaction });
          if (driver) {
              driver.license_number = license_number;
              await driver.save({ transaction });
          } else {
              await Driver.create({
                  id: user.id,
                  license_number,
              }, { transaction });
          }
      }

      await transaction.commit();
      res.status(200).json({ message: "User updated successfully!", user });

  } catch (error) {
      await transaction.rollback();
      console.error("Error in user update:", error);
      res.status(500).json({ message: "Internal server error." });
  }
},

// Delete user
exports.deleteUser = async (req, res) => {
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
}