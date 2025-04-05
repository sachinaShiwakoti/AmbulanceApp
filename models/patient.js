const { Sequelize } = require("sequelize");
const sequelize = require("../utils/database");
const User = require("./user");


const Patient = sequelize.define('patient', {
    id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        allowNull: false,
        references: {
            model: User,
            key: 'id'
        }
    },
    medical_history: {
        type: Sequelize.TEXT,
        allowNull: true
    },
    preferred_language: {
        type: Sequelize.STRING,
        allowNull: false
    }
});

module.exports = Patient;