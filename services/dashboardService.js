const { Op } = require('sequelize');
const { Patient, User, Hospital, Trip, AmbulanceRequest, Ambulance } = require('../models');

const getAdminDashboardStats = async () => {
    try {
        // Get total trips
        const totalTrips = await Trip.count();

        // Get total drivers
        const totalDrivers = await User.count({
            where: { role: 'driver' }
        });

        // Get total patients
        const totalPatients = await User.count({
            where: { role: 'patient' }
        });

        // Get active trips (trips with status not completed)
        const activeTrips = await Trip.count({
            where: {
                status: {
                    [Op.notIn]: ['Completed', 'Cancelled']
                }
            }
        });

        return {
            totalTrips,
            totalDrivers,
            totalPatients,
            activeTrips
        };
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        throw error;
    }
};

const getPatientDashboardStats = async (patientId) => {
    // Fetch the patient profile along with their family members
    console.log(patientId);

    const patient = await User.findByPk(patientId, {
        include: [{
            model: User,
            as: 'familyMembers',
            through: { attributes: [] }
        }]
    });

    if (!patient) {
        throw new Error('Patient not found');
    }

    // Get the family members from the patient
    const familyMembers = patient.familyMembers;

    // Fetch trips for family members (using patientIds)
    const familyMembersTrips = await Trip.findAll({
        include: [
            {
                model: AmbulanceRequest,
                as: 'request',
                include: [
                    {
                        model: User,
                        as: 'requestPatient',
                        attributes: ['name', 'email', 'phoneNumber', 'profile_picture']
                    }, {
                        model: Hospital,
                        as: 'destinationHospital',
                        attributes: ['name', 'address']
                    },
                    {
                        model: Ambulance,
                        as: 'assignedAmbulance',
                        attributes: ['vehicle_number']
                    }, {
                        model: User,
                        as: 'requestDriver',
                        attributes: ['name', 'email', 'phoneNumber', 'profile_picture']
                    }
                ],
                where: {
                    patient_id: {
                        [Op.in]: familyMembers.map(member => member.id)
                    }
                }
            }
        ],
        limit: 5,
        order: [['createdAt', 'DESC']]
    });

    // Fetch the most recent trips for the given patient
    const recentTrips = await Trip.findAll({
        include: [{
            model: AmbulanceRequest,
            as: 'request',
            where: { patient_id: patientId },
            include: [{
                model: Hospital,
                as: 'destinationHospital',
                attributes: ['id', 'name', 'phone', 'lat_lng']
            }, {
                model: User,
                as: 'requestDriver',
                attributes: ['id', 'name', 'phoneNumber'],
                include: [{
                    model: Ambulance,
                    as: 'assignedAmbulance',
                    attributes: ['vehicle_number']
                }]
            }]
        }],
        order: [['createdAt', 'DESC']],
        limit: 5,
    });

    // Fetch the 5 most recent hospitals (this is assumed to be static or simplified for now)
    const hospitals = await Hospital.findAll({
        limit: 5
    });

    // Return the stats
    return {
        patient,
        recentTrips,
        familyMembersTrips,
        hospitals
    };
};

const getDriverDashboardStats = async (driverId) => {
    // Fetch the patient profile along with their family members
    console.log(driverId);

    const driver = await User.findByPk(driverId, {

    });

    if (!driver) {
        throw new Error('Driver not found');
    }



    // Fetch the most recent trips for the given patient
    const recentTrips = await Trip.findAll({
        include: [{
            model: AmbulanceRequest,
            as: 'request',
            where: { driver_id: driverId },
            include: [{
                model: Hospital,
                as: 'destinationHospital',
                attributes: ['id', 'name', 'phone', 'lat_lng']
            }, {
                model: User,
                as: 'requestDriver',
                attributes: ['id', 'name', 'phoneNumber'],
                include: [{
                    model: Ambulance,
                    as: 'assignedAmbulance',
                    attributes: ['vehicle_number']
                }]
                ,
            }, {
                model: User,
                as: 'requestPatient',
                attributes: ['id', 'name', 'phoneNumber'],
            }]
        }],
        order: [['createdAt', 'DESC']],
        limit: 5,
    });

    // Fetch the 5 most recent hospitals (this is assumed to be static or simplified for now)
    const hospitals = await Hospital.findAll({
        limit: 5
    });

    // Return the stats
    return {
        driver,
        recentTrips,
        hospitals
    };
};



module.exports = {
    getAdminDashboardStats,
    getPatientDashboardStats,
    getDriverDashboardStats
}; 