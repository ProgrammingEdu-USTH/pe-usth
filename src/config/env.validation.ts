import * as Joi from 'joi';

const throttleLimit = (mac_dinh: number) =>
  Joi.number().integer().min(1).max(10_000_000).default(mac_dinh);

const throttleTtl = (mac_dinh: number) =>
  Joi.number().integer().min(1).max(86_400).default(mac_dinh);

export const envValidationSchema = Joi.object({
  PORT: Joi.number().integer().min(1).max(65535).default(5000),

  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  THROTTLE_DISABLED: Joi.when('NODE_ENV', {
    is: 'production',
    then: Joi.string().valid('false'),
    otherwise: Joi.string().valid('true', 'false'),
  }),

  ARENA_GRADER_SANDBOX: Joi.string()
    .valid('pyodide', 'docker', 'remote')
    .default('pyodide'),
  ARENA_RUNNER_URL: Joi.when('ARENA_GRADER_SANDBOX', {
    is: 'remote',
    then: Joi.string().uri().required(),
    otherwise: Joi.string().allow('').optional(),
  }),
  ARENA_RUNNER_SECRET: Joi.when('ARENA_GRADER_SANDBOX', {
    is: 'remote',
    then: Joi.string().min(16).required(),
    otherwise: Joi.string().allow('').optional(),
  }),
  ARENA_SANDBOX_IMAGE: Joi.string().allow('').optional(),
  ARENA_SANDBOX_MEMORY: Joi.string()
    .pattern(/^\d+[mg]$/)
    .allow('')
    .optional(),

  THROTTLE_IP_HOUR_LIMIT: throttleLimit(1000),
  THROTTLE_IP_DAY_LIMIT: throttleLimit(10000),
  THROTTLE_LOGIN_LIMIT: throttleLimit(20),
  THROTTLE_LOGIN_TTL_SECONDS: throttleTtl(60),
  THROTTLE_REGISTER_LIMIT: throttleLimit(10),
  THROTTLE_REGISTER_TTL_SECONDS: throttleTtl(60),
  THROTTLE_GUEST_LIMIT: throttleLimit(120),
  THROTTLE_GUEST_TTL_SECONDS: throttleTtl(3600),
  THROTTLE_BADGE_LIMIT: throttleLimit(240),
  THROTTLE_EVENTS_LIMIT: throttleLimit(600),
  THROTTLE_EVENTS_TTL_SECONDS: throttleTtl(3600),
  THROTTLE_CONSENT_LIMIT: throttleLimit(20),
  THROTTLE_CONSENT_TTL_SECONDS: throttleTtl(3600),
  THROTTLE_WEB_VITALS_LIMIT: throttleLimit(60),
  THROTTLE_WEB_VITALS_TTL_SECONDS: throttleTtl(60),
  THROTTLE_FORUM_POST_LIMIT: throttleLimit(10),
  THROTTLE_FORUM_POST_TTL_SECONDS: throttleTtl(600),
  THROTTLE_FORUM_COMMENT_LIMIT: throttleLimit(30),
  THROTTLE_FORUM_COMMENT_TTL_SECONDS: throttleTtl(600),
  THROTTLE_SWEEP_INTERVAL_MS: Joi.number()
    .integer()
    .min(1000)
    .max(3_600_000)
    .default(60_000),
  THROTTLE_MAX_KEYS: Joi.number()
    .integer()
    .min(1000)
    .max(10_000_000)
    .default(200_000),

  TRUST_PROXY_HOPS: Joi.number().integer().min(0).max(3).default(0),
  HEALTH_PROXY_PROBE: Joi.string().valid('true', 'false').optional(),

  DATABASE_URL: Joi.string().required(),
  DIRECT_URL: Joi.string().required(),

  POSTTEST_DELAY_DAYS: Joi.number().integer().min(0).max(30).default(7),

  DIAGNOSTIC_ENABLED: Joi.boolean().default(false),

  CONSENT_TEXT_VERSION: Joi.string()
    .pattern(/^[A-Za-z0-9._-]{1,32}$/)
    .allow('')
    .default(''),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES: Joi.string().default('30m'),
  JWT_REFRESH_EXPIRES: Joi.string().default('8h'),
  JWT_GUEST_REFRESH_EXPIRES: Joi.string().default('30d'),

  REFRESH_COOKIE_SAMESITE: Joi.string()
    .valid('lax', 'strict', 'none')
    .default('lax'),

  FRONTEND_URL: Joi.string().uri().required(),
  ALLOWED_ORIGINS: Joi.string().required(),

  GOOGLE_CLIENT_ID: Joi.string().optional().allow(''),
  GOOGLE_CLIENT_SECRET: Joi.string().optional().allow(''),
  GOOGLE_CALLBACK_URL: Joi.string().uri().optional(),
  FACEBOOK_CLIENT_ID: Joi.string().optional().allow(''),
  FACEBOOK_CLIENT_SECRET: Joi.string().optional().allow(''),
  FACEBOOK_CALLBACK_URL: Joi.string().uri().optional(),

  RESEND_API_KEY: Joi.string().optional().allow(''),
  MAIL_FROM: Joi.string().optional().allow(''),

  GEMINI_API_KEY: Joi.string().optional().allow(''),
  GEMINI_MODEL: Joi.string().optional(),
  GEMINI_BASE_URL: Joi.string().uri().optional(),
  GEMINI_SYSTEM_PROMPT: Joi.string().optional(),
  GEMINI_TIMEOUT_MS: Joi.number().integer().min(1000).max(120000).optional(),
  GEMINI_MAX_CHARS: Joi.number().integer().min(100).max(20000).optional(),
  GEMINI_HOUR_LIMIT: Joi.number().integer().min(1).optional(),
  GEMINI_DAILY_LIMIT: Joi.number().integer().min(1).optional(),
});
