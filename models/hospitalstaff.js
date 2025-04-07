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
    staff_role: {
        type: DataTypes.STRING,
        allowNull: false
    }
});

module.exports = HospitalStaff;