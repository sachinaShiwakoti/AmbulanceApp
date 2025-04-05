// CREATE TABLE ambulance_requests (
//     request_id INT AUTO_INCREMENT PRIMARY KEY,
//     patient_id INT NOT NULL,
//     pickup_location_lat DECIMAL(10,8),
//     pickup_location_long DECIMAL(11,8),
//     hospital_id INT NOT NULL,
//     request_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
//     status ENUM('Pending', 'Accepted', 'Rejected', 'Completed') DEFAULT 'Pending',
//     driver_id INT,
//     FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
//     FOREIGN KEY (hospital_id) REFERENCES hospitals(hospital_id),
//     FOREIGN KEY (driver_id) REFERENCES users(user_id)
// );

const sequelize = require("../utils/database");
const DataTypes = require("sequelize");

const AmbulanceRequest = sequelize.define('ambulance_request', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    patient_id: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    pickup_location_lat: {
        type: DataTypes.DECIMAL(10, 8),
        allowNull: true
    },
    pickup_location_long: {
        type: DataTypes.DECIMAL(11, 8),
        allowNull: true
    },
    hospital_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    ambulance_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    request_time: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    },
    status: {
        type: DataTypes.ENUM('Pending', 'Accepted', 'Cancelled', 'Completed'),
        defaultValue: 'Pending'
    },
    severity: {
        type: DataTypes.ENUM('Low', 'Medium', 'High'),
        allowNull: true
    },
    reason: {
        type: DataTypes.STRING,
        allowNull: true
    },
    driver_id: {
        type: DataTypes.INTEGER,
        allowNull: true
    }
});

module.exports = AmbulanceRequest;