
const sequelize = require("../utils/database");
const DataTypes = require("sequelize");
const User = require("./user");
const Hospital = require("./hospital");

const HospitalStaff = sequelize.define('hospital_staff', {
    id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        primaryKey: true,
        references: {
            model: User,
            key: 'id'
        }
    },
    hospital_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: Hospital,
            key: 'id'
        }
    },
    role: {
        type: DataTypes.ENUM('Doctor', 'Nurse', 'Receptionist'),
        allowNull: false
    }
});
User.hasOne(HospitalStaff, { foreignKey: "id" });
HospitalStaff.belongsTo(User, { foreignKey: "id" });

Hospital.hasMany(HospitalStaff, { foreignKey: "hospital_id" });
HospitalStaff.belongsTo(Hospital, { foreignKey: "hospital_id" });

module.exports = HospitalStaff;