const jwt = require('jsonwebtoken');
const { HTTP401Error } = require('../errors/httpErrors');
require('dotenv').config();

module.exports = (req, res, next) => {
    const authHeader = req.get('Authorization');
    console.log("Auth Header:", authHeader);
    
    if (!authHeader) {
        console.log("No Authorization header found");
        throw new HTTP401Error('Not authenticated. Invalid access token.');
    }
    
    const token = authHeader.split(' ')[1];
    console.log("Token extracted:", token ? "Token present" : "No token");
    
    let decodedToken;
    try {
        decodedToken = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
        console.log("Token verified successfully, user ID:", decodedToken.id);
    } catch (err) {
        console.log("Token verification failed:", err.message);
        throw new HTTP401Error('Not authenticated. Invalid access token.');
    }
    
    if (!decodedToken) {
        console.log("No decoded token");
        throw new HTTP401Error('Not authenticated. Invalid access token.');
    }
    
    req.id = decodedToken.id;
    next();
};