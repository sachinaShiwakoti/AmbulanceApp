const { HTTP400Error, HTTP404Error, HTTP422Error } = require('../errors/httpErrors');
const APIError = require('../errors/apiError');
const BaseError = require('../errors/baseError');

const errorHandler = (err, req, res, next) => {
    console.log(err);
    let statusCode = err.httpCode || 500;
    let message = err.message || 'Something went wrong';
    let name = err.name || 'APIError';
    let data = err.data || {};

    // Log the error stack in development mode
    if (process.env.NODE_ENV === 'development') {
        console.error(err.stack);
    }

    // Custom handling for operational errors
    console.log(err instanceof BaseError);
    if (err instanceof BaseError) {
        console.log('BaseError');
        // Operational errors
        statusCode = err.httpCode;
        message = err.message;
        name = err.name;
        data = err.data;
    } else {
        // Non-operational errors
        const internalError = new APIError(
            'InternalServerError',
            500,
            false,
            'An unexpected error occurred'
        );
        statusCode = internalError.httpCode;
        message = internalError.message;
        name = internalError.name;
    }

    res.status(statusCode).json({
        name,
        message,
        statusCode,
        ...data
    });
};

module.exports = errorHandler;
