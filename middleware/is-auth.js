const jwt = require('jsonwebtoken');
const { HTTP401Error } = require('../errors/httpErrors');
require('dotenv').config();

module.exports = (req, res, next) => {
    const authHeader = req.get('Authorization');
    if (!authHeader) {
        throw new HTTP401Error('Not authenticated. Invalid access token.');
    }
    const token = authHeader.split(' ')[1];
    let decodedToken;
    try {
        decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    } catch (err) {
        throw new HTTP401Error('Not authenticated. Invalid access token.');
    }
    if (!decodedToken) {
        throw new HTTP401Error('Not authenticated. Invalid access token.');
    }
    req.id = decodedToken.id;
    next();
};