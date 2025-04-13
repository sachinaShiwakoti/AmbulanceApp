const sequelize = require("../utils/database");
const User = require('./user');
const Driver = require('./driver');
const Ambulance = require('./ambulance');
const AmbulanceRequest = require('./ambulancerequest');
const Hospital = require('./hospital');
const HospitalStaff = require('./hospitalstaff');
const Patient = require('./patient');
const Trip = require('./trip');

// Define all associations
// User associations
User.hasOne(Driver, { foreignKey: 'id', as: 'driverProfile' });
Driver.belongsTo(User, { foreignKey: 'id', as: 'user' });

User.hasOne(Patient, { foreignKey: 'id', as: 'patientProfile' });
Patient.belongsTo(User, { foreignKey: 'id', as: 'user' });

User.hasOne(HospitalStaff, { foreignKey: 'id', as: 'hospitalStaffProfile' });
HospitalStaff.belongsTo(User, { foreignKey: 'id', as: 'user' });

User.hasOne(Ambulance, { foreignKey: 'driver_id', as: 'assignedAmbulance' });
Ambulance.belongsTo(User, { foreignKey: 'driver_id', as: 'ambulanceDriver' });

User.hasMany(AmbulanceRequest, { foreignKey: 'patient_id', as: 'requestsAsPatient' });
AmbulanceRequest.belongsTo(User, { foreignKey: 'patient_id', as: 'requestPatient' });

User.hasMany(AmbulanceRequest, { foreignKey: 'driver_id', as: 'requestsAsDriver' });
AmbulanceRequest.belongsTo(User, { foreignKey: 'driver_id', as: 'requestDriver' });

// HospitalStaff associations
HospitalStaff.belongsTo(Hospital, { foreignKey: 'hospital_id', as: 'hospital' });
Hospital.hasMany(HospitalStaff, { foreignKey: 'hospital_id', as: 'staff' });

// Hospital associations
Hospital.hasMany(AmbulanceRequest, { foreignKey: 'hospital_id', as: 'requests' });
AmbulanceRequest.belongsTo(Hospital, { foreignKey: 'hospital_id', as: 'destinationHospital' });

// Ambulance associations
Ambulance.hasMany(AmbulanceRequest, { foreignKey: 'ambulance_id', as: 'requests' });
AmbulanceRequest.belongsTo(Ambulance, { foreignKey: 'ambulance_id', as: 'assignedAmbulance' });

// AmbulanceRequest associations
AmbulanceRequest.hasOne(Trip, { foreignKey: 'request_id', as: 'trip' });
Trip.belongsTo(AmbulanceRequest, { foreignKey: 'request_id', as: 'request' });

// User.hasOne(PasswordResetToken, { foreignKey: 'userId', as: 'passwordResetToken' });
// PasswordResetToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Family relationship (many-to-many between users)
User.belongsToMany(User, {
  as: 'familyMembers',
  through: 'family',
  foreignKey: 'userId',
  otherKey: 'familyMemberId'
});

module.exports = {
  User,
  Driver,
  Ambulance,
  AmbulanceRequest,
  Hospital,
  HospitalStaff,
  Patient,
  Trip,
};