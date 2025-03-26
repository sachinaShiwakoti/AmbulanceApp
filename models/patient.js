const sequelize = require("../utils/database");
const User = require("./user");


const Patient = sequelize.define('patient', {
    id: {
        type: sequelize.Sequelize.INTEGER,
        primaryKey: true,
        allowNull: false,
        references: {
            model: User,
            key: 'id'
        }
    },
    medical_history: {
        type: sequelize.Sequelize.TEXT,
        allowNull: true
    },
    preferred_language: {
        type: sequelize.Sequelize.STRING,
        allowNull: false
    }
});

Patient.belongsTo(User, { foreignKey: 'id' });
User.hasOne(Patient, { foreignKey: 'id' });

module.exports = Patient;