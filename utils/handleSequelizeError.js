const { Sequelize } = require("sequelize");
const { HTTP400Error, HTTP500Error } = require("../errors/httpErrors");

function handleSequelizeError(error) {
    console.log("Sequelize handler Error: ", error?.parent?.sqlMessage);

    if (error instanceof Sequelize.ValidationError) {
        // Check if the error is due to unique constraint violation (duplicate entry)

        if (error.errors.some(e => e.type === 'unique violation')) {
            // Handle unique constraint violation
            throw new HTTP400Error(`Validation Error: ${error.errors[0].message}`);
        }
        // Handle other validation errors
        throw new HTTP400Error(`Validation Error: ${error.message}`);
    } else if (error instanceof Sequelize.DatabaseError) {
        // General database error (e.g., invalid query, connection issues)
        throw new HTTP500Error(`Database Operation Failed: ${error.message}`);
    } else {
        // Catch-all for other errors
        throw new HTTP500Error(`Internal Server Error: ${error.message}`);
    }
}

module.exports = handleSequelizeError;
