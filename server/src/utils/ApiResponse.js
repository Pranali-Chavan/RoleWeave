class ApiResponse {
  /**
   * Builds a standardized API response payload.
   * @param {string} message
   * @param {*} [data={}]
   * @param {object|null} [meta=null]
   */
  constructor(message = 'Request completed successfully', data = {}, meta = null) {
    this.success = true
    this.message = message
    this.data = data
    this.meta = meta
  }

  /**
   * Sends a standardized JSON success response.
   */
  static send(res, statusCode = 200, message = 'Request completed successfully', data = {}, meta = null) {
    return res.status(statusCode).json(new ApiResponse(message, data, meta))
  }
}

module.exports = ApiResponse
