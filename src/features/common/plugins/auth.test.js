import Boom from '@hapi/boom'
import crypto from 'node:crypto'
import { auth } from './auth.js'
import { config } from '~/src/config/index.js'
import { jwtVerify } from 'jose'

vi.mock('jose', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    jwtVerify: vi.fn()
  }
})

vi.mock('../helpers/logging/log-helpers.js', () => ({
  logBusinessError: vi.fn()
}))

vi.mock('~/src/features/common/helpers/logging/logger.js', () => ({
  createLogger: () => ({ error: vi.fn() })
}))

const ISSUER = 'aws'
const AUDIENCE = 'land-grants-api'
const ALGORITHMS = ['RS256']

const VALID_TOKEN = 'my-service-token'
const GAS_TOKEN = 'gas-service-token'
const GAS_TOKEN_HASH = crypto
  .createHash('sha256')
  .update(GAS_TOKEN, 'utf8')
  .digest('hex')
const ENCRYPTION_KEY = 'encryption-key-123456789012345678901234' // betterleaks:allow

function encryptToken(token, encryptionKey) {
  const iv = crypto.randomBytes(12)
  const key = crypto.scryptSync(encryptionKey, 'salt', 32)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)

  let encrypted = cipher.update(token, 'utf8', 'base64')
  encrypted += cipher.final('base64')
  const authTag = cipher.getAuthTag()
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted}`
}

const createHMock = () => ({
  authenticated: vi.fn().mockReturnValue('ok')
})

/**
 * Set up the plugin with appropriate mocks and return the auth function we're testing
 * @param {object} request fake request for our test; server.app will be attached to it after setup
 */
function setUpPlugin(request) {
  let authenticateFn
  const fakeServer = {
    app: {},
    auth: {
      scheme: (name, impl) => {
        const schemeImpl = impl()
        authenticateFn = schemeImpl.authenticate
      },
      strategy: vi.fn(),
      default: vi.fn()
    }
  }
  auth.plugin.register(fakeServer)
  request.server = fakeServer

  return authenticateFn
}

describe('auth plugin', () => {
  beforeEach(() => {
    config.set('auth.encryptionKey', ENCRYPTION_KEY)
    config.set('auth.gasTokenHash', GAS_TOKEN_HASH)
    config.set('auth.jwt.audience', AUDIENCE)
    config.set('auth.jwt.issuer', ISSUER)
    config.set('auth.jwt.jwksUri', 'https://www.example.com/jwks')
    config.set('auth.token', VALID_TOKEN)

    jwtVerify.mockRejectedValue(new Error('JWT error'))
  })

  afterEach(() => {
    ;[
      'auth.encryptionKey',
      'auth.gasTokenHash',
      'auth.jwt.audience',
      'auth.jwt.issuer',
      'auth.jwt.jwksUri',
      'auth.token'
    ].forEach((v) => {
      config.set(v, config.default(v))
    })
    config.set('auth.jwt.jwksUri', config.default('auth.jwt.jwksUri'))
  })

  describe('authenticate (common behaviour)', () => {
    it('throws Boom.unauthorized when Authorization header is missing', async () => {
      const request = { headers: {} }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      await expect(authenticateFn(request, h)).rejects.toThrow(Boom.Boom)
    })

    it('throws Boom.unauthorized for non-Bearer token', async () => {
      const request = { headers: { authorization: 'Basic lol:no' } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      await expect(authenticateFn(request, h)).rejects.toThrow(Boom.Boom)
    })
  })

  describe('authenticate (static token)', () => {
    it('authenticates successfully with valid token', async () => {
      const encrypted = encryptToken(VALID_TOKEN, ENCRYPTION_KEY)
      const encodedHeader = Buffer.from(encrypted).toString('base64')

      const request = { headers: { authorization: `Bearer ${encodedHeader}` } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      const result = await authenticateFn(request, h)
      expect(result).toBe('ok')
      expect(h.authenticated).toHaveBeenCalledWith({
        credentials: { authenticated: true }
      })
    })

    it('authenticates GAS when its bearer token matches the configured hash', async () => {
      const request = { headers: { authorization: `Bearer ${GAS_TOKEN}` } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      const result = await authenticateFn(request, h)
      expect(result).toBe('ok')
      expect(h.authenticated).toHaveBeenCalledWith({
        credentials: { authenticated: true }
      })
    })

    it('throws Boom.unauthorized when server token is not configured', async () => {
      config.set('auth.token', undefined)

      const request = { headers: { authorization: 'Bearer xyz' } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      await expect(authenticateFn(request, h)).rejects.toThrow(Boom.Boom)
    })

    it('throws Boom.unauthorized when encryption key is not configured', async () => {
      config.set('auth.encryptionKey', undefined)

      const request = { headers: { authorization: 'Bearer xyz' } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      await expect(authenticateFn(request, h)).rejects.toThrow(Boom.Boom)
    })

    it('throws Boom.unauthorized for malformed token', async () => {
      const request = { headers: { authorization: 'Bearer badtoken' } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      await expect(authenticateFn(request, h)).rejects.toThrow(Boom.Boom)
    })

    it('throws Boom.unauthorized for token mismatch', async () => {
      const encrypted = encryptToken('wrong-token', ENCRYPTION_KEY)
      const encodedHeader = Buffer.from(encrypted).toString('base64')

      const request = { headers: { authorization: `Bearer ${encodedHeader}` } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      await expect(authenticateFn(request, h)).rejects.toThrow(Boom.Boom)
    })
  })

  describe('authenticate (JWT)', () => {
    it('throws Boom.authorized if the JWT is invalid', async () => {
      jwtVerify.mockRejectedValue(new Error('JWT error'))

      const request = { headers: { authorization: 'Bearer dummy' } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      await expect(authenticateFn(request, h)).rejects.toThrow(Boom.Boom)

      expect(jwtVerify).toHaveBeenCalledWith('dummy', request.server.app.JWKS, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ALGORITHMS
      })
    })

    it('returns a success if the JWT is valid', async () => {
      jwtVerify.mockResolvedValue(undefined)

      const request = { headers: { authorization: 'Bearer dummy' } }
      const h = createHMock()
      const authenticateFn = setUpPlugin(request)

      const res = await authenticateFn(request, h)
      expect(res).toBe('ok')
      expect(h.authenticated).toHaveBeenCalledWith({
        credentials: { authenticated: true }
      })

      expect(jwtVerify).toHaveBeenCalledWith('dummy', request.server.app.JWKS, {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ALGORITHMS
      })
    })
  })
})
