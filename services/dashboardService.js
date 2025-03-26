const Trip = require('../models/trip');
const User = require('../models/user');
const AmbulanceRequest = require('../models/ambulanceRequest');
const { Op } = require('sequelize');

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

module.exports = {
    getAdminDashboardStats
}; 