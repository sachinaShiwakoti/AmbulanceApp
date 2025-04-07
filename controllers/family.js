const familyService = require('../services/familyService');

const familyController = {
  // Get family members for a user
  getFamilyByPatientId: async (req, res) => {
    try {
      const userId = req.id;
      const familyMembers = await familyService.getFamilyByPatientId(userId);
      res.json({ data: familyMembers });
    } catch (error) {
      console.error('Error in getFamilyByPatientId controller:', error);
      res.status(500).json({ error: error.message });
    }
  },

  // Add a family member
  addFamilyMember: async (req, res) => {
    try {
      const userId = req.id;
      const { familyMemberId } = req.body;

      if (!familyMemberId) {
        return res.status(400).json({ error: 'Family member ID is required' });
      }

      const updatedFamily = await familyService.addFamilyMember(userId, familyMemberId);
      res.json({ data: updatedFamily });
    } catch (error) {
      console.error('Error in addFamilyMember controller:', error);
      res.status(500).json({ error: error.message });
    }
  },

  // Remove a family member
  removeFamilyMember: async (req, res) => {
    try {
      const userId = req.id;
      const { familyMemberId } = req.params;

      if (!familyMemberId) {
        return res.status(400).json({ error: 'Family member ID is required' });
      }

      const updatedFamily = await familyService.removeFamilyMember(userId, familyMemberId);
      res.json({ data: updatedFamily });
    } catch (error) {
      console.error('Error in removeFamilyMember controller:', error);
      res.status(500).json({ error: error.message });
    }
  }
};

module.exports = familyController;

