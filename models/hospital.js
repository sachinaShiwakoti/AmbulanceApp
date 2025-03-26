const { DataTypes } = require("sequelize");
const sequelize = require("../utils/database");

const Hospital = sequelize.define('hospital', {
    id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    phone: {
        type: DataTypes.STRING,
        allowNull: true
    },
    address: {
        type: DataTypes.STRING,
        allowNull: true
    },
    lat_lng: {
        type: DataTypes.STRING,
        allowNull: true
    },
    // available_beds: {
    //     type: DataTypes.INTEGER,
    //     defaultValue: 0
    // },
    // emergency_services: {
    //     type: DataTypes.BOOLEAN,
    //     defaultValue: false
    // },
    // icu_availability: {
    //     type: DataTypes.BOOLEAN,
    //     defaultValue: false
    // }
});


module.exports = Hospital;