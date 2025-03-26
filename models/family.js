const { DataTypes } = require('sequelize');
const sequelize = require('../utils/database');
const User = require('./user');

const Family = sequelize.define('family', {
  patientId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: User,
      key: 'id'
    }
  },
  secondPatientId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: User,
      key: 'id'
    }
  }
}, {
  indexes: [
    {
      unique: true,
      fields: ['patientId', 'secondPatientId']
    }
  ]
});

module.exports = Family;

// Associations
User.hasMany(Family, { foreignKey: 'patientId', as: 'firstPatient' });
User.hasMany(Family, { foreignKey: 'secondPatientId', as: 'secondPatient' });

Family.belongsTo(User, { foreignKey: 'patientId', as: 'firstPatient' });
Family.belongsTo(User, { foreignKey: 'secondPatientId', as: 'secondPatient' });
