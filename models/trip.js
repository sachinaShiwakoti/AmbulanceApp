// CREATE TABLE trips (
//     trip_id INT AUTO_INCREMENT PRIMARY KEY,
//     request_id INT NOT NULL,
//     status ENUM('Picked Up', 'En Route', 'Arrived at Hospital', 'Completed') DEFAULT 'Picked Up',
//     start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
//     end_time TIMESTAMP,
//     FOREIGN KEY (request_id) REFERENCES ambulance_requests(request_id)
// );


const sequelize = require("../utils/database");
const DataTypes = require("sequelize");
const AmbulanceRequest = require("./ambulanceRequest");

const Trip = sequelize.define('trip', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    request_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: AmbulanceRequest,
            key: 'id'
        }
    },
    status: {
        type: DataTypes.ENUM('Picked Up', 'En Route', 'Arrived at Hospital', 'Completed'),
        defaultValue: 'En Route'
    },
    start_time: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    },
    end_time: {
        type: DataTypes.DATE,
        allowNull: true
    },
    start_lat: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true
    },
    start_long: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true
    },
    end_lat: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true
    },
    end_long: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true
    }
});

Trip.belongsTo(AmbulanceRequest, { foreignKey: 'request_id' });
AmbulanceRequest.hasOne(Trip, { foreignKey: 'request_id' });



module.exports = Trip;