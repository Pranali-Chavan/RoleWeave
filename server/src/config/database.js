const mongoose = require('mongoose')
const { env } = require('./env')

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
}

let listenersRegistered = false

function registerConnectionListeners() {
  if (listenersRegistered) {
    return
  }

  mongoose.connection.on('connected', () => {
    if (!env.isTest) {
      console.info('[database] MongoDB connected')
    }
  })

  mongoose.connection.on('disconnected', () => {
    if (!env.isTest) {
      console.warn('[database] MongoDB disconnected')
    }
  })

  mongoose.connection.on('error', (err) => {
    console.error(`[database] MongoDB error: ${err.message}`)
  })

  listenersRegistered = true
}

/**
 * Establishes the Mongoose connection when MONGODB_URI is configured.
 * Avoids duplicate connections and allows development startup without a URI.
 */
async function connectDatabase() {
  registerConnectionListeners()

  if (!env.MONGODB_URI) {
    if (!env.isTest) {
      console.warn(
        '[database] MONGODB_URI is not set. Running without a database connection; readiness checks will report unavailable.',
      )
    }
    return {
      connected: false,
      configured: false,
      state: 'disconnected',
    }
  }

  const currentState = mongoose.connection.readyState
  if (currentState === 1 || currentState === 2) {
    return {
      connected: currentState === 1,
      configured: true,
      state: READY_STATE_LABELS[currentState] || 'unknown',
    }
  }

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    })

    return {
      connected: mongoose.connection.readyState === 1,
      configured: true,
      state: READY_STATE_LABELS[mongoose.connection.readyState] || 'connected',
    }
  } catch (err) {
    console.error(`[database] Failed to connect to MongoDB: ${err.message}`)
    if (env.isProduction) {
      throw err
    }
    return {
      connected: false,
      configured: true,
      state: READY_STATE_LABELS[mongoose.connection.readyState] || 'disconnected',
    }
  }
}

/**
 * Gracefully closes the active Mongoose connection if open.
 */
async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}

/**
 * Returns non-sensitive MongoDB readiness state.
 */
function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState
  return {
    ready: readyState === 1,
    configured: env.hasDatabaseUri,
    state: READY_STATE_LABELS[readyState] || 'unknown',
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
}
