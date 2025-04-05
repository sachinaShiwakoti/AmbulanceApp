const { DataTypes } = require("sequelize");
const sequelize = require("../utils/database");

const HospitalStaff = sequelize.define('hospital_staff', {
    id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true
    },
    hospital_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    role: {
        type: DataTypes.ENUM('Doctor', 'Nurse', 'Receptionist'),
        allowNull: false
    }
});

module.exports = HospitalStaff;