'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // First, remove all columns except id and license_number
    await queryInterface.removeColumn('drivers', 'vehicle_number');
    await queryInterface.removeColumn('drivers', 'vehicle_type');
    await queryInterface.removeColumn('drivers', 'experience_years');
    await queryInterface.removeColumn('drivers', 'createdAt');
    await queryInterface.removeColumn('drivers', 'updatedAt');

    // Modify the license_number column to ensure it's unique and not null
    await queryInterface.changeColumn('drivers', 'license_number', {
      type: Sequelize.STRING,
      allowNull: false,
      unique: true
    });
  },

  async down(queryInterface, Sequelize) {
    // Add back all the removed columns
    await queryInterface.addColumn('drivers', 'vehicle_number', {
      type: Sequelize.STRING,
      allowNull: true
    });
    await queryInterface.addColumn('drivers', 'vehicle_type', {
      type: Sequelize.STRING,
      allowNull: true
    });
    await queryInterface.addColumn('drivers', 'experience_years', {
      type: Sequelize.INTEGER,
      allowNull: true
    });
    await queryInterface.addColumn('drivers', 'createdAt', {
      type: Sequelize.DATE,
      allowNull: false
    });
    await queryInterface.addColumn('drivers', 'updatedAt', {
      type: Sequelize.DATE,
      allowNull: false
    });

    // Reset the license_number column to its original state
    await queryInterface.changeColumn('drivers', 'license_number', {
      type: Sequelize.STRING,
      allowNull: false,
      unique: true
    });
  }
};
