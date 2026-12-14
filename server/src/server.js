const { env } = require('./config/env')
const { connectDatabase, disconnectDatabase } = require('./config/database')
const { app } = require('./app')

let httpServer = null

async function startServer() {
  await connectDatabase()

  httpServer = app.listen(env.PORT, () => {
    console.info(
      `[server] RoleWeave Express API listening on port ${env.PORT} (${env.NODE_ENV})`,
    )
  })

  return httpServer
}

async function shutdown(signal) {
  console.info(`[server] Received ${signal}. Shutting down gracefully...`)

  try {
    if (httpServer) {
      await new Promise((resolve, reject) => {
        httpServer.close((err) => (err ? reject(err) : resolve()))
      })
    }
    await disconnectDatabase()
    console.info('[server] Shutdown complete')
    process.exit(0)
  } catch (err) {
    console.error(`[server] Error during shutdown: ${err.message}`)
    process.exit(1)
  }
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

startServer().catch((err) => {
  console.error(`[server] Failed to start server: ${err.message}`)
  process.exit(1)
})
