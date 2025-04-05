const sequelize = require("../utils/database");
const { DataTypes } = require("sequelize");
const User = require('./user');

const Driver = sequelize.define('driver', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        allowNull: false,
        references: {
            model: User,
            key: 'id'
        }
    },
    license_number: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    }
}, {
    timestamps: false // Disable timestamps since we removed these columns
});

module.exports = Driver; 