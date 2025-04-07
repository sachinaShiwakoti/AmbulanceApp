const { User } = require('../models');
const { Op } = require('sequelize');

const familyService = {
  // Get family members for a user
  getFamilyByPatientId: async (userId) => {
    try {
      const user = await User.findByPk(userId, {
        include: [{
          model: User,
          as: 'familyMembers',
          through: { attributes: [] } // Don't include join table attributes
        }]
      });

      if (!user) {
        throw new Error('User not found');
      }

      return user.familyMembers;
    } catch (error) {
      console.error('Error in getFamilyByPatientId:', error);
      throw error;
    }
  },
  

  // Add a family member
  addFamilyMember: async (userId, familyMemberId) => {
    try {
      if (userId === familyMemberId) {
        throw new Error("A user cannot be related to themselves");
      }

      const user = await User.findByPk(userId);
      const familyMember = await User.findByPk(familyMemberId);

      if (!user || !familyMember) {
        throw new Error('User or family member not found');
      }

      // Add the relationship in both directions
      await user.addFamilyMember(familyMember);
      
      return await familyService.getFamilyByPatientId(userId);
    } catch (error) {
      console.error('Error in addFamilyMember:', error);
      throw error;
    }
  },

  // Remove a family member
  removeFamilyMember: async (userId, familyMemberId) => {
    try {
      if (userId === familyMemberId) {
        throw new Error("A user cannot be related to themselves");
      }

      const user = await User.findByPk(userId);
      const familyMember = await User.findByPk(familyMemberId);

      if (!user || !familyMember) {
        throw new Error('User or family member not found');
      }

      // Remove the relationship in both directions
      await user.removeFamilyMember(familyMember);
      
      return await familyService.getFamilyByPatientId(userId);
    } catch (error) {
      console.error('Error in removeFamilyMember:', error);
      throw error;
    }
  }
};

module.exports = familyService;


