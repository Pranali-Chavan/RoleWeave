class ApiError extends Error {
  /**
   * Represents a structured operational API error.
   * @param {number} statusCode
   * @param {string} message
   * @param {Array<object>|null} [errors=null]
   */
  constructor(statusCode, message, errors = null) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.errors = errors
    this.isOperational = true
    Error.captureStackTrace(this, this.constructor)
  }
}

module.exports = ApiError
