//Your ApiResponse class is used to send successful and standardized API responses from your Node.js / Express backend to the frontend.
class ApiResponse {
  constructor(statusCode, data, message="success") {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400;
  }
}

export {ApiResponse}; 