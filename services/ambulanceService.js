const { Op } = require('sequelize');
const Ambulance = require('../models/ambulance');
const User = require('../models/user');

const getAvailableAmbulances = async (driverIds) => {
    const ambulances = await Ambulance.findAll({
        where: {
            driver_id: { [Op.in]: driverIds },
            availability_status: "Available"
        },
        include: [{ model: User, as: "driver", attributes: ["id", "name", "email", "phoneNumber"] }]
    });
    // return json object
    return ambulances.map(ambulance => ({
        id: ambulance.id,
        vehicle_number: ambulance.vehicle_number,
        driver_id: ambulance.driver_id,
        driver_name: ambulance.driver?.name || null,
        driver_email: ambulance.driver?.email || null,
        driver_phone: ambulance.driver?.phoneNumber || null,
        availability_status: ambulance.availability_status,
        last_location_lat: ambulance.last_location_lat,
        last_location_long: ambulance.last_location_long
    }));
};
const getAmbulanceLocation = async (ambulanceId) => {
    const ambulance = await Ambulance.findByPk(ambulanceId);
    return {
        id: ambulance.id,
        last_location_lat: ambulance.last_location_lat,
        last_location_long: ambulance.last_location_long
    };
}

const setAmbulanceLocation = async (driver_id, latitude, longitude) => {
    const ambulance = await Ambulance.findOne({ where: { driver_id } });
    ambulance.last_location_lat = latitude;
    ambulance.last_location_long = longitude;
    await ambulance.save();
};
module.exports = { getAvailableAmbulances, getAmbulanceLocation, setAmbulanceLocation };