const { env } = require('../config/env')
const { getDatabaseStatus } = require('../config/database')
const { checkIntelligenceHealth } = require('../services/intelligence.service')
const ApiError = require('../utils/ApiError')
const ApiResponse = require('../utils/ApiResponse')

/**
 * Liveness probe: confirms Express process is running regardless of downstream services.
 */
function getLiveness(_req, res) {
  return ApiResponse.send(res, 200, 'RoleWeave API is running', {
    service: 'roleweave-api',
    status: 'ok',
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  })
}

/**
 * Readiness probe: reports MongoDB connection readiness.
 */
function getReadiness(_req, res, next) {
  const dbStatus = getDatabaseStatus()

  if (!dbStatus.ready) {
    return next(
      new ApiError(503, 'Database is not ready', [
        {
          service: 'mongodb',
          configured: dbStatus.configured,
          state: dbStatus.state,
        },
      ]),
    )
  }

  return ApiResponse.send(res, 200, 'Service is ready', {
    status: 'ready',
    database: {
      status: dbStatus.state,
    },
  })
}

/**
 * Intelligence connectivity check: verifies Express -> FastAPI communication.
 */
async function getIntelligenceHealth(req, res, next) {
  try {
    const checker =
      req.app.locals.checkIntelligenceHealth || checkIntelligenceHealth
    const intelligenceStatus = await checker()

    return ApiResponse.send(res, 200, 'Intelligence service is reachable', {
      intelligence: intelligenceStatus,
    })
  } catch (err) {
    return next(err)
  }
}

module.exports = {
  getLiveness,
  getReadiness,
  getIntelligenceHealth,
}
