const { patientService, uploadProfilePicture } = require('../services/patientService');

class PatientController {
  async getProfile(req, res) {
    try {
      const patientId = req.id;
      console.log(patientId);
      const profile = await patientService.getPatientProfile(patientId);
      res.json({ status: 'success', data: profile });
    } catch (error) {
      res.status(500).json({ status: 'error', message: error.message });
    }
  }

  async updateProfile(req, res) {
    try {
      const patientId = req.id;
      const updateData = req.body;
      const updatedProfile = await patientService.updatePatientProfile(patientId, updateData);
      res.json({ status: 'success', data: updatedProfile });
    } catch (error) {
      res.status(500).json({ status: 'error', message: error.message });
    }
  }

  async updateProfilePicture(req, res) {
    try {
      const patientId = req.id;
      
      // Handle file upload using multer middleware
      uploadProfilePicture(req, res, async (err) => {
        if (err) {
          return res.status(400).json({ 
            status: 'error', 
            message: err.message || 'Error uploading file' 
          });
        }

        if (!req.file) {
          return res.status(400).json({ 
            status: 'error', 
            message: 'No file uploaded' 
          });
        }

        try {
          const updatedProfile = await patientService.updateProfilePicture(patientId, req.file);
          res.json({ 
            status: 'success', 
            data: updatedProfile,
            message: 'Profile picture updated successfully' 
          });
        } catch (error) {
          res.status(500).json({ status: 'error', message: error.message });
        }
      });
    } catch (error) {
      res.status(500).json({ status: 'error', message: error.message });
    }
  }
}

module.exports = new PatientController(); 