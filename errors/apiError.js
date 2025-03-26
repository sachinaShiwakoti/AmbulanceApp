// src/errors/apiError.js

const BaseError = require('./baseError');
const { HttpStatusCode } = require('../utils/httpStatusCodes');

class APIError extends BaseError {
    constructor(name, httpCode = HttpStatusCode.INTERNAL_SERVER, isOperational = true, description = 'Internal server error') {
        super(name, httpCode, isOperational, description);
    }
}

module.exports = APIError;
