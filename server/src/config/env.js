const path = require('path')
const dotenv = require('dotenv')
const { z } = require('zod')

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const urlSchema = z
  .string()
  .trim()
  .url({ message: 'Must be a valid URL including protocol (http:// or https://)' })

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z.string().trim().optional().default(''),
    CLIENT_URL: z.string().trim().optional(),
    INTELLIGENCE_SERVICE_URL: z.string().trim().optional(),
    INTERNAL_SERVICE_TOKEN: z
      .string({ required_error: 'INTERNAL_SERVICE_TOKEN is required' })
      .trim()
      .min(16, 'INTERNAL_SERVICE_TOKEN must be at least 16 characters long'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
  })
  .superRefine((data, ctx) => {
    const isProd = data.NODE_ENV === 'production'

    if (data.MONGODB_URI) {
      const validMongoScheme =
        data.MONGODB_URI.startsWith('mongodb://') ||
        data.MONGODB_URI.startsWith('mongodb+srv://')
      if (!validMongoScheme) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI must start with mongodb:// or mongodb+srv://',
        })
      }
    } else if (isProd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required in production',
      })
    }

    const clientUrl = data.CLIENT_URL || (isProd ? '' : 'http://localhost:5173')
    if (!clientUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CLIENT_URL'],
        message: 'CLIENT_URL is required in production',
      })
    } else {
      const origins = clientUrl
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)

      if (origins.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CLIENT_URL'],
          message: 'CLIENT_URL must contain at least one valid origin',
        })
      }

      for (const origin of origins) {
        if (origin === '*' && isProd) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CLIENT_URL'],
            message: 'Wildcard (*) CLIENT_URL is not allowed in production',
          })
          continue
        }
        const parsed = urlSchema.safeParse(origin)
        if (!parsed.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['CLIENT_URL'],
            message: `Invalid origin URL in CLIENT_URL: ${origin}`,
          })
        }
      }
    }

    const intelligenceUrl =
      data.INTELLIGENCE_SERVICE_URL || (isProd ? '' : 'http://127.0.0.1:8000')
    if (!intelligenceUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['INTELLIGENCE_SERVICE_URL'],
        message: 'INTELLIGENCE_SERVICE_URL is required in production',
      })
    } else {
      const parsed = urlSchema.safeParse(intelligenceUrl)
      if (!parsed.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['INTELLIGENCE_SERVICE_URL'],
          message: 'INTELLIGENCE_SERVICE_URL must be a valid http(s) URL',
        })
      }
    }
  })

function loadEnv(rawEnv = process.env) {
  const result = envSchema.safeParse(rawEnv)
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `- ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n')
    throw new Error(`Invalid environment configuration:\n${details}`)
  }

  const parsed = result.data
  const clientUrl = parsed.CLIENT_URL || 'http://localhost:5173'
  const intelligenceServiceUrl = (
    parsed.INTELLIGENCE_SERVICE_URL || 'http://127.0.0.1:8000'
  ).replace(/\/+$/, '')

  return Object.freeze({
    NODE_ENV: parsed.NODE_ENV,
    PORT: parsed.PORT,
    MONGODB_URI: parsed.MONGODB_URI,
    CLIENT_URL: clientUrl,
    ALLOWED_ORIGINS: clientUrl
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    INTELLIGENCE_SERVICE_URL: intelligenceServiceUrl,
    INTERNAL_SERVICE_TOKEN: parsed.INTERNAL_SERVICE_TOKEN,
    RATE_LIMIT_WINDOW_MS: parsed.RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_MAX_REQUESTS: parsed.RATE_LIMIT_MAX_REQUESTS,
    isProduction: parsed.NODE_ENV === 'production',
    isDevelopment: parsed.NODE_ENV === 'development',
    isTest: parsed.NODE_ENV === 'test',
    hasDatabaseUri: Boolean(parsed.MONGODB_URI),
  })
}

const env = loadEnv()

module.exports = {
  env,
  loadEnv,
}
