const { describe, it, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const request = require('supertest')

process.env.NODE_ENV = 'test'
process.env.PORT = '5055'
process.env.MONGODB_URI = ''
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.INTELLIGENCE_SERVICE_URL = 'http://127.0.0.1:8000'
process.env.INTERNAL_SERVICE_TOKEN = 'test-internal-service-token-123456'

const { createApp } = require('../src/app')
const { requestIntelligence } = require('../src/services/intelligence.service')
const ApiError = require('../src/utils/ApiError')

describe('Health endpoints and intelligence service communication', () => {
  const app = createApp()

  afterEach(() => {
    delete app.locals.checkIntelligenceHealth
  })

  it('GET /api/v1/health returns liveness status 200', async () => {
    const res = await request(app).get('/api/v1/health')

    assert.equal(res.status, 200)
    assert.equal(res.body.success, true)
    assert.equal(res.body.message, 'RoleWeave API is running')
    assert.equal(res.body.data.service, 'roleweave-api')
    assert.equal(res.body.data.status, 'ok')
    assert.equal(res.body.meta, null)
  })

  it('GET /api/v1/health/ready returns 503 when MongoDB is disconnected', async () => {
    const res = await request(app).get('/api/v1/health/ready')

    assert.equal(res.status, 503)
    assert.equal(res.body.success, false)
    assert.equal(res.body.message, 'Database is not ready')
    assert.ok(Array.isArray(res.body.errors))
    assert.equal(res.body.errors[0].service, 'mongodb')
    assert.equal(res.body.errors[0].state, 'disconnected')
  })

  it('GET /api/v1/health/intelligence returns 200 when FastAPI health check succeeds', async () => {
    app.locals.checkIntelligenceHealth = async () => ({
      service: 'roleweave-intelligence',
      status: 'ok',
      version: 'v1',
      environment: 'test',
    })

    const res = await request(app).get('/api/v1/health/intelligence')

    assert.equal(res.status, 200)
    assert.equal(res.body.success, true)
    assert.equal(res.body.message, 'Intelligence service is reachable')
    assert.deepEqual(res.body.data.intelligence, {
      service: 'roleweave-intelligence',
      status: 'ok',
      version: 'v1',
      environment: 'test',
    })
  })

  it('GET /api/v1/health/intelligence returns 503 without leaking secrets when FastAPI fails', async () => {
    app.locals.checkIntelligenceHealth = async () => {
      throw new ApiError(503, 'Intelligence service is currently unavailable')
    }

    const res = await request(app).get('/api/v1/health/intelligence')
    const rawBody = JSON.stringify(res.body)

    assert.equal(res.status, 503)
    assert.equal(res.body.success, false)
    assert.equal(res.body.message, 'Intelligence service is currently unavailable')
    assert.equal(res.body.errors, null)
    assert.equal(rawBody.includes('test-internal-service-token-123456'), false)
    assert.equal(rawBody.includes('127.0.0.1:8000'), false)
  })

  it('requestIntelligence sends X-Internal-Token and handles connection/timeout failures cleanly', async () => {
    let capturedHeaders = null

    const mockSuccessFetch = async (_url, init) => {
      capturedHeaders = init.headers
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ service: 'roleweave-intelligence', status: 'ok' }),
      }
    }

    const okResult = await requestIntelligence('/internal/v1/health', {
      fetchImpl: mockSuccessFetch,
    })
    assert.equal(okResult.status, 'ok')
    assert.equal(
      capturedHeaders['X-Internal-Token'],
      'test-internal-service-token-123456',
    )

    const mockNetworkErrorFetch = async () => {
      throw new Error('connect ECONNREFUSED 127.0.0.1:8000')
    }

    await assert.rejects(
      () =>
        requestIntelligence('/internal/v1/health', {
          fetchImpl: mockNetworkErrorFetch,
        }),
      (err) =>
        err instanceof ApiError &&
        err.statusCode === 503 &&
        err.message === 'Intelligence service is currently unavailable',
    )

    const mockAbortFetch = async () => {
      const abortErr = new Error('The operation was aborted')
      abortErr.name = 'AbortError'
      throw abortErr
    }

    await assert.rejects(
      () =>
        requestIntelligence('/internal/v1/health', {
          fetchImpl: mockAbortFetch,
        }),
      (err) =>
        err instanceof ApiError &&
        err.statusCode === 503 &&
        err.message === 'Intelligence service request timed out',
    )
  })
})
