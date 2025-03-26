// src/errors/baseError.js

class BaseError extends Error {
    constructor(name, httpCode, isOperational, description, data = null) {
        super(description);
        Object.setPrototypeOf(this, new.target.prototype);

        this.name = name;
        this.httpCode = httpCode;
        this.isOperational = isOperational; // This is used to determine if the error is operational or not which means if it is a known error or not
        this.message = description;
        this.data = data;
        Error.captureStackTrace(this);
    }
}

module.exports = BaseError;
