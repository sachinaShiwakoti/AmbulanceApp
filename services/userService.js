const HospitalStaff = require('../models/hospitalStaff');
const Patient = require('../models/patient');
const User = require('../models/user');
exports.getUser = async (id) => {
    const user = await User.findByPk(id, {
        include: [
            { model: Patient },
            { model: HospitalStaff }
        ]
    });

    if (!user) {
        throw new Error("User not found");
    }

    return user;
};


exports.getUserByEmail = async (email) => {
    const user = await User.findOne({ where: { email } });
    if (!user) {
        throw new Error('User not found');
    }
    return user;
};

