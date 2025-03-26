const sequelize = require("../utils/database");
const User = require("./user");


const Ambulance = sequelize.define('ambulance', {
    id: {
        type: sequelize.Sequelize.INTEGER,
        autoIncrement: true,
        allowNull: false,
        primaryKey: true
    },
    vehicle_number: {
        type: sequelize.Sequelize.STRING,
        allowNull: false,
        unique: true
    },
    driver_id: {
        type: sequelize.Sequelize.INTEGER,
        allowNull: false,
        references: {
            model: User,
            key: 'id',

        },
        validate: {
            async isAmbulanceDriver(value) {
                const user = await User.findByPk(value);
                if (!user || user.role !== "driver") {
                    throw new Error("Driver must have role 'driver'");
                }
            },
        },
    },
    availability_status: {
        type: sequelize.Sequelize.ENUM('Available', 'On Trip', 'Offline'),
        defaultValue: 'Available'
    },
    last_location_lat: {
        type: sequelize.Sequelize.DECIMAL(10, 8),
        allowNull: true
    },
    last_location_long: {
        type: sequelize.Sequelize.DECIMAL(11, 8),
        allowNull: true
    }
});

Ambulance.belongsTo(User, { foreignKey: 'driver_id', as: 'driver' });
User.hasOne(Ambulance, { foreignKey: 'driver_id', as: 'driver' });

module.exports = Ambulance;