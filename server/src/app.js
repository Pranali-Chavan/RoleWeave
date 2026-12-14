const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')
const { env } = require('./config/env')
const apiRoutes = require('./routes')
const requestLogger = require('./middleware/requestLogger')
const notFound = require('./middleware/notFound')
const errorHandler = require('./middleware/errorHandler')
const ApiError = require('./utils/ApiError')

function createApp() {
  const app = express()

  // Security headers
  app.use(helmet())

  // Restricted CORS configured via CLIENT_URL
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.ALLOWED_ORIGINS.includes(origin)) {
          return callback(null, true)
        }
        return callback(new ApiError(403, 'CORS origin not allowed'))
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  )

  // Request parsing with safe payload size limits
  app.use(express.json({ limit: '100kb' }))
  app.use(express.urlencoded({ extended: true, limit: '100kb' }))

  // Request logging
  app.use(requestLogger)

  // API rate limiting
  const apiLimiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest,
    handler(_req, _res, next) {
      next(new ApiError(429, 'Too many requests, please try again later'))
    },
  })

  app.use('/api/v1', apiLimiter, apiRoutes)

  // 404 & centralized error handling
  app.use(notFound)
  app.use(errorHandler)

  return app
}

const app = createApp()

module.exports = {
  app,
  createApp,
}
