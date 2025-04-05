const sequelize = require("../utils/database");
const DataTypes = require("sequelize");

const Ambulance = sequelize.define('ambulance', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    vehicle_number: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    driver_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    availability_status: {
        type: DataTypes.ENUM('Available', 'On Trip', 'Offline'),
        defaultValue: 'Available'
    },
    last_location_lat: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true
    },
    last_location_long: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true
    }
});

module.exports = Ambulance;