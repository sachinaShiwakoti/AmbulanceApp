const { HospitalStaff, Patient, User } = require('../models/index');

exports.getUser = async (id) => {
    const user = await User.findByPk(id, {
        include: [
            { model: Patient, as: 'patientProfile' },
            { model: HospitalStaff, as: 'hospitalStaffProfile' }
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

