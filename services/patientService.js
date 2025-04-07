const Patient = require('../models/patient');
const User = require('../models/user');
const { Op } = require('sequelize');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

// Configure multer for profile picture uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = 'uploads/profile_pictures';
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error, null);
    }
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Not an image! Please upload only images.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

class PatientService {
  async getPatientProfile(patientId) {
    try {
      const patient = await Patient.findOne({
        where: { id: patientId },
        include: [{
          model: User,
          as: 'user',
          attributes: ['name', 'email', 'phoneNumber', 'profile_picture']
        }]
      });
      const flattenedPatient = {
        id: patient.id,
        name: patient.user.name,
        email: patient.user.email,
        phoneNumber: patient.user.phoneNumber,
        profilePicture: patient.user.profile_picture,
        medicalHistory: patient.medical_history,
        preferredLanguage: patient.preferred_language

      };
      return flattenedPatient;
    } catch (error) {
      console.log(error);
      throw new Error('Error fetching patient profile: ' + error.message);
    }
  }

  async updatePatientProfile(patientId, updateData) {
    try {
      const patient = await Patient.findByPk(patientId);
      if (!patient) {
        throw new Error('Patient not found');
      }
      console.log(updateData);

      // Update patient-specific fields
      await patient.update({
        medical_history: updateData.medicalHistory
      });

      // Update user fields if provided
      if (updateData.name || updateData.email || updateData.phoneNumber) {
        await User.update({
          name: updateData.name,
          email: updateData.email,
          phoneNumber: updateData.phoneNumber
        }, {
          where: { id: patientId }
        });
      }

      // Fetch fresh data after update
      const updatedPatient = await Patient.findOne({
        where: { id: patientId },
        include: [{
          as: 'user',
          model: User,
          attributes: ['name', 'email', 'phoneNumber', 'profile_picture']
        }]
      });

      // Transform the data to match the expected format
      return {
        data: {
          id: updatedPatient.id,
          name: updatedPatient.user.name,
          email: updatedPatient.user.email,
          phoneNumber: updatedPatient.user.phoneNumber,
          profile_picture: updatedPatient.user.profile_picture,
          medical_history: updatedPatient.medical_history
        }
      };
    } catch (error) {
      throw new Error('Error updating patient profile: ' + error.message);
    }
  }

  async updateProfilePicture(patientId, file) {
    try {
      const user = await User.findByPk(patientId);
      if (!user) {
        throw new Error('User not found');
      }
      // Delete old profile picture if exists
      if (user.profile_picture) {
        try {
          await fs.unlink(user.profile_picture);
        } catch (error) {
          console.error('Error deleting old profile picture:', error);
        }
      }

      // Update profile picture path
      const profilePicturePath = file.path;
      await user.update({ profile_picture: profilePicturePath });

      // Fetch updated user data
      const updatedUser = await User.findByPk(patientId, {
        attributes: ['id', 'name', 'email', 'phoneNumber', 'profile_picture']
      });

      return {
        data: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          phoneNumber: updatedUser.phoneNumber,
          profile_picture: updatedUser.profile_picture
        }
      };
    } catch (error) {
      throw new Error('Error updating profile picture: ' + error.message);
    }
  }
}

module.exports = {
  patientService: new PatientService(),
  uploadProfilePicture: upload.single('profile_picture')
}; 