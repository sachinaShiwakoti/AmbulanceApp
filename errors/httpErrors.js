// src/errors/httpErrors.js

const BaseError = require('./baseError');
const { HttpStatusCode } = require('../utils/httpStatusCodes');

class HTTP400Error extends BaseError {
    constructor(description = 'Bad request') {
        super('BadRequest', HttpStatusCode.BAD_REQUEST, true, description);
    }
}

class HTTP401Error extends BaseError {
    constructor(description = 'Unauthorized') {
        super('Unauthorized', HttpStatusCode.UNAUTHORIZED, true, description);
    }
}

class HTTP403Error extends BaseError {
    constructor(description = 'Forbidden') {
        super('Forbidden', HttpStatusCode.FORBIDDEN, true, description);
    }
}

class HTTP404Error extends BaseError {
    constructor(description = 'Not found') {
        super('NotFound', HttpStatusCode.NOT_FOUND, true, description);
    }
}

class HTTP405Error extends BaseError {
    constructor(description = 'Method Not Allowed') {
        super('MethodNotAllowed', HttpStatusCode.METHOD_NOT_ALLOWED, true, description);
    }
}

class HTTP406Error extends BaseError {
    constructor(description = 'Not Acceptable') {
        super('NotAcceptable', HttpStatusCode.NOT_ACCEPTABLE, true, description);
    }
}

class HTTP408Error extends BaseError {
    constructor(description = 'Request Timeout') {
        super('RequestTimeout', HttpStatusCode.REQUEST_TIMEOUT, true, description);
    }
}

class HTTP409Error extends BaseError {
    constructor(description = 'Conflict', data = null) {
        super('Conflict', HttpStatusCode.CONFLICT, true, description, data);
    }
}

class HTTP422Error extends BaseError {
    constructor(description = 'Unprocessable Entity') {
        super('UnprocessableEntity', HttpStatusCode.UNPROCESSABLE_ENTITY, true, description);
    }
}

class HTTP429Error extends BaseError {
    constructor(description = 'Too Many Requests', data = null) {
        super('TooManyRequests', HttpStatusCode.TOO_MANY_REQUESTS, true, description, data);
    }
}

class HTTP500Error extends BaseError {
    constructor(description = 'Internal Server Error') {
        super('InternalServerError', HttpStatusCode.INTERNAL_SERVER, true, description);
    }
}

class HTTP503Error extends BaseError {
    constructor(description = 'Service Unavailable') {
        super('ServiceUnavailable', HttpStatusCode.SERVICE_UNAVAILABLE, true, description);
    }
}

module.exports = {
    HTTP400Error,
    HTTP401Error,
    HTTP403Error,
    HTTP404Error,
    HTTP405Error,
    HTTP406Error,
    HTTP408Error,
    HTTP409Error,
    HTTP422Error,
    HTTP429Error,
    HTTP500Error,
    HTTP503Error
};
