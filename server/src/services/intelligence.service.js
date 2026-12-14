const { env } = require('../config/env')
const ApiError = require('../utils/ApiError')

const DEFAULT_TIMEOUT_MS = 5000

/**
 * Sends an authenticated internal HTTP request to the FastAPI intelligence service.
 */
async function requestIntelligence(endpointPath, options = {}) {
  const {
    method = 'GET',
    body,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    fetchImpl = global.fetch,
    baseUrl = env.INTELLIGENCE_SERVICE_URL,
    token = env.INTERNAL_SERVICE_TOKEN,
  } = options

  const normalizedPath = endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`
  const targetUrl = `${baseUrl.replace(/\/+$/, '')}${normalizedPath}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const headers = {
      Accept: 'application/json',
      'X-Internal-Token': token,
    }

    const fetchOptions = {
      method,
      headers,
      signal: controller.signal,
    }

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
      fetchOptions.body = JSON.stringify(body)
    }

    const response = await fetchImpl(targetUrl, fetchOptions)

    let payload = null
    const contentType = response.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      payload = await response.json()
    }

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new ApiError(502, 'Intelligence service authentication failed')
      }
      throw new ApiError(503, 'Intelligence service returned an error response')
    }

    return payload
  } catch (err) {
    if (err instanceof ApiError) {
      throw err
    }

    if (err.name === 'AbortError') {
      throw new ApiError(503, 'Intelligence service request timed out')
    }

    throw new ApiError(503, 'Intelligence service is currently unavailable')
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Calls the FastAPI internal health endpoint to verify connectivity.
 */
async function checkIntelligenceHealth(options = {}) {
  return requestIntelligence('/internal/v1/health', options)
}

module.exports = {
  requestIntelligence,
  checkIntelligenceHealth,
}
