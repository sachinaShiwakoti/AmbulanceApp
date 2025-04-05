const driverService = require('../services/driverService');

// Get driver profile
const getProfile = async (req, res) => {
  try {
    const driverId = req.id;
    const driver = await driverService.getDriverProfile(driverId);
    res.json({data: driver});
  } catch (error) {
    console.error('Error getting driver profile:', error);
    res.status(500).json({ message: error.message });
  }
};

// Update driver profile
const updateProfile = async (req, res) => {
  try {
    const driverId = req.id;
    const updateData = req.body;
    const updatedDriver = await driverService.updateDriverProfile(driverId, updateData);
    res.json(updatedDriver);
  } catch (error) {
    console.error('Error updating driver profile:', error);
    res.status(500).json({ message: error.message });
  }
};

// Update profile picture
const updateProfilePicture = async (req, res) => {
  try {
    const driverId = req.id;
    
    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }
    
    const updatedDriver = await driverService.updateProfilePicture(driverId, req.file);
    res.json({ 
      message: 'Profile picture updated successfully',
      data: updatedDriver
    });
  } catch (error) {
    console.error('Error updating profile picture:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updateProfilePicture
}; 