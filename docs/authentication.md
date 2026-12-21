# Authentication

## API side

The following env vars configure JWT token verification for client authentication:

- `AUTH_JWT_AUDIENCE`: the `audience` value representing our service; should always be
  `land-grants-api`
- `CDP_JWT_ISSUER`: the token `issuer`, which represents our AWS account and is configured by CDP
  in real environments
- `CDP_JWT_JWKS_URI`: the URI from which to fetch cryptographic keys to verify the JWT signature;
  these belong to Amazon and are also configured for us by CDP

## JWT token authentication

Clients must authenticate by providing an AWS STS JWT token:

1. Use the STS GetWebIdentityToken request to retrieve a JWT signed by AWS, with `land-grants-api`
   as the `audience` parameter
2. Provide this JWT to the API via `Authorization: Bearer <token>`

# Authentication (legacy)

Two environment variables are required for authentication:

- `LAND_GRANTS_AUTH_TOKEN` - The token clients will encrypt and send
- `LAND_GRANTS_ENCRYPTION_KEY` - The key used for AES-256-GCM encryption (minimum 24 characters recommended)

Your `.env` file will have these, request values from a colleague.

```bash
LAND_GRANTS_AUTH_TOKEN=ASK-A-COLLEAGUE
LAND_GRANTS_ENCRYPTION_KEY=ASK-A-COLLEAGUE
```

## Client Authentication

Clients must:

1. Encrypt the `LAND_GRANTS_AUTH_TOKEN` using AES-256-GCM with the shared `LAND_GRANTS_ENCRYPTION_KEY`
2. Format the encrypted token as: `iv:authTag:encryptedData` (all base64 encoded)
3. Base64 encode the entire formatted string
4. Send as a Bearer token: `Authorization: Bearer {base64EncodedEncryptedToken}`

## GAS authentication

GAS sends its `LAND_GRANTS_TOKEN` as a bearer token:

```text
Authorization: Bearer {LAND_GRANTS_TOKEN}
```

Land Grants hashes the incoming token with SHA-256 and compares it with `GAS_AUTH_TOKEN_HASH`.

## Excluded Endpoints

The following endpoints do not require authentication:

- `GET /health` - Health check endpoint

To exclude additional endpoints from authentication, set `auth: false` in the route options:

```javascript
server.route({
  method: 'GET',
  path: '/your-endpoint',
  options: {
    auth: false
  },
  handler: (request, h) => {
    // handler code
  }
})
```
