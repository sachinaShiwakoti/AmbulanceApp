const { DataTypes } = require("sequelize");
const sequelize = require("../utils/database");

const PasswordResetToken = sequelize.define('passwordResetToken', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'users', // Ensure this matches your actual users table name
            key: 'id'
        }
    },
    token: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    isValid: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    },
    isUsed: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    }
}, {
    timestamps: true // createdAt and updatedAt fields will be automatically managed
});

module.exports = PasswordResetToken;
