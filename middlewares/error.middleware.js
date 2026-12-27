
export class ApiError extends Error {
    constructor(message, statusCode, errors = []) {
        super(message)
        this.statusCode = statusCode
        this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error'
        this.isOperational = true
        this.errors = errors

        Error.captureStackTrace(this, this.constructor)
    }
}

export const catchAsync = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next)
    }
}

// Handle JWT error
export const handleJWTError = () =>
    new ApiError('Invalid token. Please log in again!', 401)
