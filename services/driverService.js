const { User, Driver } = require('../models');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = 'uploads/profiles';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    cb(null, `driver-${req.id}-${Date.now()}${path.extname(file.originalname)}`);
  }
});

const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Not an image! Please upload an image.'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

const driverService = {
  // Get driver profile
  async getDriverProfile(driverId) {
    try {
      const driver = await Driver.findByPk(driverId, {
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email', 'phoneNumber', 'profile_picture']
        }]
      });
      
      if (!driver) {
        throw new Error('Driver not found');
      }
      
      // Create a completely flattened object
      const flattenedDriver = {
        id: driver.id,
        license_number: driver.license_number,
        name: driver.user ? driver.user.name : null,
        email: driver.user ? driver.user.email : null,
        phoneNumber: driver.user ? driver.user.phoneNumber : null,
        profile_picture: driver.user ? driver.user.profile_picture : null
      };
      
      // Return in the format expected by the frontend
      return { data: flattenedDriver };
    } catch (error) {
      console.error('Error getting driver profile:', error);
      throw error;
    }
  },
  
  // Update driver profile
  async updateDriverProfile(driverId, updateData) {
    try {
      const driver = await Driver.findByPk(driverId, {
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email', 'phoneNumber', 'profile_picture']
        }]
      });
      
      if (!driver) {
        throw new Error('Driver not found');
      }
      
      // Update driver-specific fields
      const driverFields = ['license_number'];
      const driverData = {};
      
      driverFields.forEach(field => {
        if (updateData[field] !== undefined) {
          driverData[field] = updateData[field];
        }
      });
      
      await driver.update(driverData);
      
      // Update user fields if provided
      const userFields = ['name', 'email', 'phoneNumber'];
      const userData = {};
      
      userFields.forEach(field => {
        if (updateData[field] !== undefined) {
          userData[field] = updateData[field];
        }
      });
      
      if (Object.keys(userData).length > 0 && driver.user) {
        await driver.user.update(userData);
      }
      
      // Fetch updated data
      const updatedDriver = await Driver.findByPk(driverId, {
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email', 'phoneNumber', 'profile_picture']
        }]
      });
      
      // Return flattened response
      return {
        data: {
          id: updatedDriver.id,
          license_number: updatedDriver.license_number,
          name: updatedDriver.user ? updatedDriver.user.name : null,
          email: updatedDriver.user ? updatedDriver.user.email : null,
          phoneNumber: updatedDriver.user ? updatedDriver.user.phoneNumber : null,
          profile_picture: updatedDriver.user ? updatedDriver.user.profile_picture : null
        }
      };
    } catch (error) {
      console.error('Error updating driver profile:', error);
      throw error;
    }
  },
  
  // Update profile picture
  async updateProfilePicture(driverId, file) {
    try {
      const driver = await Driver.findByPk(driverId, {
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email', 'phoneNumber', 'profile_picture']
        }]
      });
      
      if (!driver) {
        throw new Error('Driver not found');
      }
      
      // Delete old profile picture if exists
      if (driver.user && driver.user.profile_picture) {
        const oldPicturePath = path.join(__dirname, '..', driver.user.profile_picture);
        if (fs.existsSync(oldPicturePath)) {
          fs.unlinkSync(oldPicturePath);
        }
      }
      
      // Update profile picture path
      const profilePicturePath = `uploads/profiles/${file.filename}`;
      if (!driver.user) {
        throw new Error('User not found');
      }
      await driver.user.update({ profile_picture: profilePicturePath });
      
      // Fetch updated data
      const updatedDriver = await Driver.findByPk(driverId, {
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'name', 'email', 'phoneNumber', 'profile_picture']
        }]
      });
      
      // Return flattened response
      return {
        data: {
          id: updatedDriver.id,
          license_number: updatedDriver.license_number,
          name: updatedDriver.user ? updatedDriver.user.name : null,
          email: updatedDriver.user ? updatedDriver.user.email : null,
          phoneNumber: updatedDriver.user ? updatedDriver.user.phoneNumber : null,
          profile_picture: updatedDriver.user ? updatedDriver.user.profile_picture : null
        }
      };
    } catch (error) {
      console.error('Error updating profile picture:', error);
      throw error;
    }
  },
  
  // Get multer upload middleware
  getUploadMiddleware() {
    return upload.single('profile_picture');
  }
};

module.exports = driverService; 