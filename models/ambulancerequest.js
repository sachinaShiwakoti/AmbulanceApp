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
const Patient = require("./patient");
const User = require("./user");
const Hospital = require("./hospital");
const Ambulance = require("./ambulance");


const AmbulanceRequest = sequelize.define('ambulance_request', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    patient_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: Patient,
            key: 'id'
        }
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
        allowNull: true,
        references: {
            model: Hospital,
            key: 'id'
        }
    },
    ambulance_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: Ambulance,
            key: 'id'
        }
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
        allowNull: true,
        references: {
            model: User,
            key: 'id'
        }
    }
});

AmbulanceRequest.belongsTo(User, { as: 'patient', foreignKey: 'patient_id' }); // Alias for patient
User.hasMany(AmbulanceRequest, { as: 'patientRequests', foreignKey: 'patient_id' }); // Reverse alias

AmbulanceRequest.belongsTo(User, { as: 'driver', foreignKey: 'driver_id' }); // Alias for driver
User.hasMany(AmbulanceRequest, { as: 'driverRequests', foreignKey: 'driver_id' }); // Reverse alias

AmbulanceRequest.belongsTo(Hospital, { foreignKey: 'hospital_id' });
Hospital.hasMany(AmbulanceRequest, { foreignKey: 'hospital_id' });

AmbulanceRequest.belongsTo(Ambulance, { foreignKey: 'ambulance_id' });
Ambulance.hasMany(AmbulanceRequest, { foreignKey: 'ambulance_id' });



module.exports = AmbulanceRequest;