
const nodemailer = require('nodemailer');
const userService = require('./userService');


const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'emsuremail2025@gmail.com',
        pass: 'uqnb uyjv eczj ynre'
    }
});

exports.sendPasswordResetEmail = async (userId, type, toUserEmail, token) => {
    await userService.getUser(userId);


    await transporter.sendMail({
        from: 'emsuremail2025@gmail.com',
        to: toUserEmail,
        subject: type === 'resetPassword' ? 'Password Reset' : 'Create Password',
        html: type === 'resetPassword' ?
            `<p>You requested a password reset.</p>
            <p>Click this <a href="http://localhost:5173/reset-password/${token}?reset-password=true">link</a> to set a new password.</p>` :
            `<p>Welcome to our platform.</p>
            <p>Click this <a href="http://localhost:5173/reset-password/${token}?reset-password=false">link</a> to set a password.</p>`
    });



}



exports.sendPlanSubscribedEmail = async (userId, planId) => {
    // Get user details (if needed for personalization)
    const user = await userService.getUser(userId);

    // Send email for policy subscription
    await transporter.sendMail({
        from: 'emsuremail2025@gmail.com',
        to: user.email,
        subject: 'Policy Subscribed',
        html: `
            <p>Thank you for subscribing to our policy!</p>
            <p>Click this <a href="http://localhost:5173/explore-plans/${planId}">link</a> to view your subscribed plan details.</p>
        `
    });
};
