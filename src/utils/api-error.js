//Its purpose is to create errors in a standard format whenever something goes wrong in your API.
class ApiError extends Error {
    constructor(statusCode, message="Something went wrong", errors=[], stack="") {
        super(message);
        this.statusCode = statusCode;
        this.data = null;
        this.message = message;
        this.success = false;
        this.errors = errors;

        //stack trace helps you understand where the error originated and which functions were called. if custom stack contain error then execute if condition show origin of error. otherwise, generate one automatically using Node.js.
        if (stack) {
            this.stack = stack;
        }
        else{
            Error.captureStackTrace(this, this.constructor);
        }

    }
}

export {ApiError}; 