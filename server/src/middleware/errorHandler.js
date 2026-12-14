const { ZodError } = require('zod')
const { env } = require('../config/env')
const ApiError = require('../utils/ApiError')

function normalizeError(err) {
  if (err instanceof ApiError) {
    return {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors || null,
    }
  }

  // Invalid JSON body from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return {
      statusCode: 400,
      message: 'Invalid JSON payload',
      errors: null,
    }
  }

  if (err.type === 'entity.too.large') {
    return {
      statusCode: 413,
      message: 'Request payload exceeds allowed size limit',
      errors: null,
    }
  }

  if (err instanceof ZodError) {
    return {
      statusCode: 400,
      message: 'Request validation failed',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.') || 'request',
        message: issue.message,
      })),
    }
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError' && err.errors) {
    return {
      statusCode: 400,
      message: 'Data validation failed',
      errors: Object.values(err.errors).map((item) => ({
        field: item.path || 'field',
        message: item.message,
      })),
    }
  }

  // Mongoose invalid ObjectId / type cast error
  if (err.name === 'CastError') {
    return {
      statusCode: 400,
      message: `Invalid value for field '${err.path || 'parameter'}'`,
      errors: null,
    }
  }

  // MongoDB duplicate key error (avoid exposing index names or internal schema details)
  if (err.code === 11000) {
    const fields = err.keyPattern ? Object.keys(err.keyPattern) : []
    return {
      statusCode: 409,
      message: 'A resource with the provided unique value already exists',
      errors: fields.length > 0 ? fields.map((field) => ({ field, message: 'Already exists' })) : null,
    }
  }

  // Other Mongoose / MongoDB driver errors
  if (
    err.name === 'MongoServerError' ||
    err.name === 'MongoNetworkError' ||
    err.name === 'MongooseError'
  ) {
    return {
      statusCode: 503,
      message: 'Database service is temporarily unavailable',
      errors: null,
    }
  }

  // Generic unexpected errors
  const statusCode = Number.isInteger(err.statusCode) && err.statusCode >= 400 ? err.statusCode : 500
  const message =
    env.isProduction && statusCode >= 500
      ? 'Internal server error'
      : err.message || 'Internal server error'

  return {
    statusCode,
    message,
    errors: null,
  }
}

/**
 * Centralized Express error-handling middleware.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  const normalized = normalizeError(err)

  if (normalized.statusCode >= 500 && !env.isTest) {
    console.error(`[error] ${normalized.statusCode}: ${err.message}`)
    if (!env.isProduction && err.stack) {
      console.error(err.stack)
    }
  }

  return res.status(normalized.statusCode).json({
    success: false,
    message: normalized.message,
    errors: normalized.errors,
  })
}

module.exports = errorHandler
