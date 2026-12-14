const { env } = require('../config/env')

/**
 * Logs request method, path, response status, and duration without logging headers or secrets.
 */
function requestLogger(req, res, next) {
  if (env.isTest) {
    return next()
  }

  const startTime = process.hrtime.bigint()

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6
    console.info(
      `[http] ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`,
    )
  })

  return next()
}

module.exports = requestLogger
