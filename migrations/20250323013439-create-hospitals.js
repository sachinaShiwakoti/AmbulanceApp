'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.changeColumn('trips', 'status', {
      type: Sequelize.ENUM('Picked Up', 'En Route', 'Arrived at Hospital', 'Completed'),
      defaultValue: 'En Route'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.changeColumn('trips', 'status', {
      type: Sequelize.ENUM('Picked Up', 'En Route', 'Arrived at Hospital', 'Completed'),
      defaultValue: 'Picked Up'
    });
  }
};