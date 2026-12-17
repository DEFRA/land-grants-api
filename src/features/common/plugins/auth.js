import * as undici from 'undici'
import Boom from '@hapi/boom'
import crypto from 'node:crypto'
import { config } from '~/src/config/index.js'
import { createLogger } from '../helpers/logging/logger.js'
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose'
import { logBusinessError } from '../helpers/logging/log-helpers.js'
import { promisify } from 'node:util'

const scrypt = promisify(crypto.scrypt)

const TOKEN_PARTS_COUNT = 3
const OPERATION_NAME = 'Validate auth token'
const logger = createLogger()

function tokensMatch(actualToken, expectedToken) {
  const actual = Buffer.from(actualToken)
  const expected = Buffer.from(expectedToken)

  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  )
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex')
}

/**
 * Decrypts an encrypted bearer token using AES-256-GCM
 * @param {string} encryptedToken - Token in format: iv:authTag:encryptedData (base64)
 * @returns {Promise<string | null>} Decrypted token
 */
async function decryptToken(encryptedToken) {
  const encryptionKey = config.get('auth.encryptionKey')
  if (!encryptionKey) {
    logBusinessError(logger, {
      operation: 'Decrypt token',
      error: new Error('Encryption key not configured')
    })

    return null
  }

  try {
    const parts = encryptedToken.split(':')
    if (parts.length !== TOKEN_PARTS_COUNT) {
      throw new Error('Malformed encrypted token')
    }
    const [ivB64, authTagB64, encryptedData] = encryptedToken.split(':')
    if (!ivB64 || !authTagB64 || !encryptedData) {
      throw new Error('Invalid encrypted token format')
    }

    const iv = Buffer.from(ivB64, 'base64')
    const authTag = Buffer.from(authTagB64, 'base64')
    const key = await scrypt(encryptionKey, 'salt', 32)

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(authTag)

    let decrypted = decipher.update(encryptedData, 'base64', 'utf8')
    decrypted += decipher.final('utf8')

    return decrypted
  } catch (error) {
    logBusinessError(logger, {
      operation: 'Token decryption failed',
      error
    })
    return null
  }
}

/**
 * Parse the auth header to obtain the bearer token
 *
 * Throw a Boom.unauthorized if the header format isn't the expected Bearer xxx
 * @param {string} [authHeader] - Authorization header received from client
 */
function parseBearerToken(authHeader) {
  if (!authHeader?.startsWith('Bearer ')) {
    throw Boom.unauthorized('Invalid bearer token')
  }

  return authHeader.split(' ').pop() ?? ''
}

/**
 * Validates an authentication token from the Authorization header
 * @param {string} bearerToken - Bearer token provided in Authorization header
 * @returns {Promise<{isValid: boolean, error?: string}>} Validation result
 */
async function validateAuthToken(bearerToken) {
  const gasTokenHash = config.get('auth.gasTokenHash')
  if (gasTokenHash && tokensMatch(hashToken(bearerToken), gasTokenHash)) {
    return { isValid: true }
  }

  const expectedToken = config.get('auth.token')
  if (!expectedToken) {
    logBusinessError(logger, {
      operation: OPERATION_NAME,
      error: new Error('Server auth token not configured')
    })
    return {
      isValid: false,
      error: 'Server authentication token not configured'
    }
  }

  const encryptionKey = config.get('auth.encryptionKey')
  if (!encryptionKey) {
    logBusinessError(logger, {
      operation: OPERATION_NAME,
      error: new Error('Server encryption not configured')
    })
    return { isValid: false, error: 'Server encryption not configured' }
  }

  try {
    const encryptedToken = Buffer.from(bearerToken, 'base64').toString('utf-8')
    const actualToken = await decryptToken(encryptedToken)
    if (!actualToken) {
      return { isValid: false, error: 'Invalid encrypted token' }
    }

    const matchesExpectedToken = tokensMatch(actualToken, expectedToken)

    if (!matchesExpectedToken) {
      return { isValid: false, error: 'Invalid bearer token' }
    }
  } catch (error) {
    logBusinessError(logger, {
      operation: OPERATION_NAME,
      error
    })
    return { isValid: false, error: 'Invalid encrypted token' }
  }

  return { isValid: true }
}

/**
 * Validate a client JWT (provided by AWS STS)
 * @param {string} token Bearer token from Authorization header; should be an AWS STS JWT token
 * @param {object} jwks JSON Web Key (JWK) set containing crypto keys used to validate JWT;
 *   derived from AWS public keys
 */
async function verifyJwt(token, jwks) {
  const audience = config.get('auth.jwt.audience')
  const issuer = config.get('auth.jwt.issuer')

  try {
    await jwtVerify(token, jwks, {
      issuer,
      audience,
      algorithms: ['RS256']
    })
  } catch (err) {
    logBusinessError(logger, { operation: OPERATION_NAME, error: err })
    throw Boom.unauthorized('Invalid JWT')
  }
}

const auth = {
  plugin: {
    name: 'auth',
    register: (server) => {
      const jwksUri = config.get('auth.jwt.jwksUri')
      server.app.JWKS = createRemoteJWKSet(new URL(jwksUri), {
        // @ts-expect-error - request
        [customFetch]: (...args) => {
          return undici.fetch(args[0], { ...args[1] })
        }
      })

      server.auth.scheme('bearer', () => {
        return {
          authenticate: async (request, h) => {
            const successResponse = h.authenticated({
              credentials: { authenticated: true }
            })
            const bearerToken = parseBearerToken(request.headers.authorization)
            const validation = await validateAuthToken(bearerToken)

            if (validation.isValid) {
              return successResponse
            }

            await verifyJwt(bearerToken, request.server.app.JWKS)
            return successResponse
          }
        }
      })

      server.auth.strategy('bearer', 'bearer')
      server.auth.default('bearer')
    }
  }
}

export { auth }
