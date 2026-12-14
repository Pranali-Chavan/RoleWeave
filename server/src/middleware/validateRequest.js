const ApiError = require('../utils/ApiError')

/**
 * Validates req.body, req.query, and/or req.params against Zod schemas.
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
function validateRequest(schemas = {}) {
  return (req, _res, next) => {
    const errors = []
    const targets = ['params', 'query', 'body']

    for (const target of targets) {
      const schema = schemas[target]
      if (!schema) {
        continue
      }

      const result = schema.safeParse(req[target])
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            location: target,
            field: issue.path.join('.') || target,
            message: issue.message,
          })
        }
      } else {
        req[target] = result.data
      }
    }

    if (errors.length > 0) {
      return next(new ApiError(400, 'Request validation failed', errors))
    }

    return next()
  }
}

module.exports = validateRequest
