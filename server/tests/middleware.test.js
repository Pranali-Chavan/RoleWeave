const { describe, it } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const request = require('supertest')
const { z } = require('zod')

process.env.NODE_ENV = 'test'
process.env.PORT = '5055'
process.env.MONGODB_URI = ''
process.env.CLIENT_URL = 'http://localhost:5173'
process.env.INTELLIGENCE_SERVICE_URL = 'http://127.0.0.1:8000'
process.env.INTERNAL_SERVICE_TOKEN = 'test-internal-service-token-123456'

const { createApp } = require('../src/app')
const { loadEnv } = require('../src/config/env')
const validateRequest = require('../src/middleware/validateRequest')
const errorHandler = require('../src/middleware/errorHandler')
const ApiResponse = require('../src/utils/ApiResponse')

describe('Express middleware, validation, CORS, and error handling', () => {
  const app = createApp()

  it('returns standard 404 response for unknown routes', async () => {
    const res = await request(app).get('/api/v1/unknown-route')

    assert.equal(res.status, 404)
    assert.equal(res.body.success, false)
    assert.match(res.body.message, /not found/i)
    assert.equal(res.body.errors, null)
  })

  it('returns standard 400 response for malformed JSON payloads', async () => {
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{"invalidJson": ')

    assert.equal(res.status, 400)
    assert.equal(res.body.success, false)
    assert.equal(res.body.message, 'Invalid JSON payload')
    assert.equal(res.body.errors, null)
  })

  it('blocks requests from disallowed CORS origins', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example.com')

    assert.equal(res.status, 403)
    assert.equal(res.body.success, false)
    assert.equal(res.body.message, 'CORS origin not allowed')
  })

  it('allows requests from configured CLIENT_URL origin', async () => {
    const res = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173')

    assert.equal(res.status, 200)
    assert.equal(res.headers['access-control-allow-origin'], 'http://localhost:5173')
  })

  it('validates request payloads with validateRequest and normalizes errors cleanly', async () => {
    const testApp = express()
    testApp.use(express.json())

    const schema = {
      body: z.object({
        email: z.string().email(),
        role: z.string().min(2),
      }),
    }

    testApp.post('/test-validate', validateRequest(schema), (req, res) => {
      return ApiResponse.send(res, 200, 'Validated', req.body)
    })

    testApp.get('/test-mongoose-validation', (_req, _res, next) => {
      const err = new Error('Validation failed')
      err.name = 'ValidationError'
      err.errors = { title: { path: 'title', message: 'Title is required' } }
      next(err)
    })

    testApp.get('/test-cast-error', (_req, _res, next) => {
      const err = new Error('Cast failed')
      err.name = 'CastError'
      err.path = 'id'
      next(err)
    })

    testApp.get('/test-duplicate-key', (_req, _res, next) => {
      const err = new Error('E11000 duplicate key error')
      err.code = 11000
      err.keyPattern = { email: 1 }
      next(err)
    })

    testApp.get('/test-unexpected', (_req, _res, next) => {
      next(new Error('Unexpected failure'))
    })

    testApp.use(errorHandler)

    const invalidRes = await request(testApp)
      .post('/test-validate')
      .send({ email: 'not-an-email', role: 'a' })

    assert.equal(invalidRes.status, 400)
    assert.equal(invalidRes.body.success, false)
    assert.equal(invalidRes.body.message, 'Request validation failed')
    assert.equal(invalidRes.body.errors.length, 2)

    const validRes = await request(testApp)
      .post('/test-validate')
      .send({ email: 'candidate@roleweave.dev', role: 'Engineer' })

    assert.equal(validRes.status, 200)
    assert.equal(validRes.body.success, true)
    assert.equal(validRes.body.data.email, 'candidate@roleweave.dev')

    const mongooseValRes = await request(testApp).get('/test-mongoose-validation')
    assert.equal(mongooseValRes.status, 400)
    assert.equal(mongooseValRes.body.errors[0].field, 'title')

    const castRes = await request(testApp).get('/test-cast-error')
    assert.equal(castRes.status, 400)
    assert.match(castRes.body.message, /Invalid value for field 'id'/)

    const dupRes = await request(testApp).get('/test-duplicate-key')
    assert.equal(dupRes.status, 409)
    assert.equal(dupRes.body.errors[0].field, 'email')

    const unexpectedRes = await request(testApp).get('/test-unexpected')
    assert.equal(unexpectedRes.status, 500)
    assert.equal(unexpectedRes.body.success, false)
    assert.equal('stack' in unexpectedRes.body, false)
  })

  it('validates environment variables cleanly via loadEnv', () => {
    assert.throws(
      () =>
        loadEnv({
          NODE_ENV: 'development',
        }),
      /INTERNAL_SERVICE_TOKEN/,
    )

    assert.throws(
      () =>
        loadEnv({
          NODE_ENV: 'production',
          INTERNAL_SERVICE_TOKEN: 'a-very-long-production-secret-token',
          CLIENT_URL: 'https://app.roleweave.dev',
          INTELLIGENCE_SERVICE_URL: 'http://127.0.0.1:8000',
        }),
      /MONGODB_URI is required in production/,
    )
  })
})
