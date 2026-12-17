import convict from 'convict'
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const isProduction = process.env.NODE_ENV === 'production'
const isDev = process.env.NODE_ENV === 'development'
const isTest = process.env.NODE_ENV === 'test'
const isLocal = process.env.NODE_ENV === 'local'

let defaultServiceVersion = '0.0.0'

if (isTest) {
  const file = readFileSync(path.resolve(dirname, '../../package.json'), 'utf8')
  const json = JSON.parse(file)
  defaultServiceVersion = json.version
}

const config = convict({
  serviceVersion: {
    doc: 'The service version, this variable is injected into your docker container in CDP environments',
    format: String,
    nullable: true,
    default: defaultServiceVersion,
    env: 'SERVICE_VERSION'
  },
  env: {
    doc: 'The application environment.',
    format: ['production', 'development', 'test', 'local'],
    default: 'local',
    env: 'NODE_ENV'
  },
  cdpEnvironment: {
    doc: 'The CDP environment the app is running in. With the addition of "local" for local development',
    format: [
      'local',
      'infra-dev',
      'management',
      'dev',
      'test',
      'perf-test',
      'ext-test',
      'prod'
    ],
    default: 'local',
    env: 'ENVIRONMENT'
  },
  port: {
    doc: 'The port to bind.',
    format: 'port',
    default: 3001,
    env: 'PORT'
  },
  serviceName: {
    doc: 'Api Service Name',
    format: String,
    default: 'land-grants-api'
  },
  postgres: {
    host: {
      doc: 'Postgres Land Data DB host',
      format: String,
      default: 'localhost',
      env: 'POSTGRES_HOST'
    },
    hostRead: {
      doc: 'Postgres Land Data DB host',
      format: String,
      default: 'localhost',
      env: 'POSTGRES_HOST_READ'
    },
    region: {
      doc: 'Postgres Land Data DB region',
      format: String,
      default: 'eu-west-2',
      env: 'POSTGRES_REGION'
    },
    database: {
      doc: 'Postgres Land Data DB name',
      format: String,
      default: 'land_grants_api',
      env: 'POSTGRES_DATABASE'
    },
    user: {
      doc: 'Postgres Land Data DB username',
      format: String,
      default: 'land_grants_api',
      env: 'POSTGRES_USERNAME'
    },
    passwordForLocalDev: {
      doc: 'Postgres Land Data DB password',
      format: String,
      default: 'land_grants_api',
      env: 'POSTGRES_PASSWORD'
    }
  },
  s3: {
    region: {
      doc: 'S3 Land Data DB region',
      format: String,
      default: 'eu-west-2',
      env: 'AWS_REGION'
    },
    endpoint: {
      doc: 'S3 Land Data DB endpoint',
      format: String,
      default: 'http://localhost:4566',
      env: 'S3_ENDPOINT'
    },
    bucket: {
      doc: 'S3 Land Grants Ingest bucket',
      format: String,
      default: 'land-data',
      env: 'INGEST_BUCKET'
    }
  },
  sqs: {
    region: {
      doc: 'SQS region',
      format: String,
      default: 'eu-west-2',
      env: 'AWS_REGION'
    },
    endpoint: {
      doc: 'SQS endpoint (LocalStack in local/test environments)',
      format: String,
      default: 'http://localhost:4566',
      env: 'SQS_ENDPOINT'
    },
    queueUrl: {
      doc: 'Grants config broker update SQS queue URL',
      format: String,
      default: 'http://localhost:4566/000000000000/grants_config_broker_update',
      env: 'GRANTS_CONFIG_QUEUE_URL'
    }
  },
  aws: {
    region: {
      doc: 'AWS region',
      format: String,
      default: 'eu-west-2',
      env: 'AWS_REGION'
    }
  },
  sns: {
    endpoint: {
      doc: 'AWS SNS endpoint (local/dev only; in CDP this is typically not required)',
      format: String,
      default: 'http://localhost:4566',
      env: 'SNS_ENDPOINT'
    },
    auditTopicArn: {
      doc: 'SNS topic ARN for audit events (fcp_audit_land_grants_api)',
      format: String,
      default: 'arn:aws:sns:eu-west-2:000000000000:fcp_audit_land_grants_api',
      env: 'SNS_TOPIC_ARN_AUDIT'
    }
  },
  grantsConfig: {
    s3Bucket: {
      doc: 'S3 bucket containing grants config files (locally: configs-bucket, remotely: grants-config)',
      format: String,
      default: 'configs-bucket',
      env: 'GRANTS_CONFIG_BUCKET'
    }
  },
  ingest: {
    endpoint: {
      doc: 'Ingest endpoint',
      format: String,
      default: 'https://cdp-uploader.dev.cdp-int.defra.cloud/initiate',
      env: 'INGEST_ENDPOINT'
    },
    callback: {
      doc: 'Ingest callback',
      format: String,
      default:
        'https://land-grants-api.dev.cdp-int.defra.cloud/cdp-uploader-callback',
      env: 'INGEST_CALLBACK'
    },
    grantsUiHost: {
      doc: 'Frontend URL',
      format: String,
      default: 'https://grants-ui.dev.cdp-int.defra.cloud',
      env: 'GRANTS_UI_HOST'
    },
    maxConcurrentWorkers: {
      doc: 'Maximum number of concurrent ingest worker threads. Each worker uses one DB connection, so total DB connections from ingest equals this value. Keep below the pool max (10) to leave headroom for API/stats connections.',
      format: Number,
      default: 5,
      env: 'INGEST_MAX_CONCURRENT_WORKERS'
    }
  },
  auth: {
    token: {
      doc: 'Bearer token for Service to Service authentication support',
      format: String,
      default: '',
      env: 'LAND_GRANTS_AUTH_TOKEN',
      sensitive: true
    },
    gasTokenHash: {
      doc: 'SHA-256 hash of the bearer token used by the GAS service',
      format: String,
      default: '',
      env: 'GAS_AUTH_TOKEN_HASH',
      sensitive: true
    },
    encryptionKey: {
      doc: 'Encryption key for securing bearer token transmission',
      format: String,
      default: '',
      env: 'LAND_GRANTS_ENCRYPTION_KEY',
      sensitive: true
    },
    jwt: {
      audience: {
        doc: 'Audience value referring to our service in JWTs accepted from API consumers',
        format: String,
        default: 'land-grants-api',
        env: 'AUTH_JWT_AUDIENCE'
      },
      issuer: {
        doc: 'Issuer name for JWTs accepted from API consumers; configured by CDP',
        format: String,
        default: '',
        env: 'CDP_JWT_ISSUER'
      },
      jwksUri: {
        doc: 'Where to find public keys (belonging to AWS) used to verify JWT tokens. Configured by CDP.',
        format: String,
        env: 'CDP_JWT_JWKS_URI',
        ...(isProduction ? {} : { default: 'https://www.example.com' })
      }
    }
  },
  root: {
    doc: 'Project root',
    format: String,
    default: path.resolve(dirname, '../..')
  },
  isProduction: {
    doc: 'If this application running in the production environment',
    format: Boolean,
    default: isProduction
  },
  isDevelopment: {
    doc: 'If this application running in the development environment',
    format: Boolean,
    default: isDev
  },
  isTest: {
    doc: 'If this application running in the test environment',
    format: Boolean,
    default: isTest
  },
  isLocal: {
    doc: 'If this application running in the local environment',
    format: Boolean,
    default: isLocal
  },
  loadPostgresData: {
    doc: 'If we need to load the postgres data',
    format: Boolean,
    default: false,
    env: 'LOAD_POSTGRES_DATA'
  },
  taskLockTimeoutMinutes: {
    doc: 'Timeout for task locks in minutes',
    format: Number,
    default: 5,
    env: 'TASK_LOCK_TIMEOUT_MINUTES'
  },
  log: {
    enabled: {
      doc: 'Is logging enabled',
      format: Boolean,
      default: !isTest,
      env: 'LOG_ENABLED'
    },
    level: {
      doc: 'Logging level',
      format: ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'],
      default: 'info',
      env: 'LOG_LEVEL'
    },
    format: {
      doc: 'Format to output logs in.',
      format: ['ecs', 'pino-pretty'],
      default: isProduction ? 'ecs' : 'pino-pretty',
      env: 'LOG_FORMAT'
    },
    redact: {
      doc: 'Log paths to redact',
      format: Array,
      default: isProduction
        ? ['req.headers.authorization', 'req.headers.cookie', 'res.headers']
        : ['req', 'res', 'responseTime']
    }
  },
  isSecureContextEnabled: {
    doc: 'Enable Secure Context',
    format: Boolean,
    default: isProduction,
    env: 'ENABLE_SECURE_CONTEXT'
  },
  isMetricsEnabled: {
    doc: 'Enable metrics reporting',
    format: Boolean,
    default: isProduction,
    env: 'ENABLE_METRICS'
  },
  tracing: {
    header: {
      doc: 'Which header to track',
      format: String,
      default: 'x-cdp-request-id',
      env: 'TRACING_HEADER'
    }
  },
  dal: {
    apiEndpoint: {
      doc: 'DAL GraphQL endpoint',
      format: String,
      default: '',
      env: 'DAL_API_ENDPOINT'
    },
    useEntraAuth: {
      doc:
        'Whether to authenticate to DAL with an ENTRA token. This is REQUIRED in all ' +
        'environments other than dev, and when using the DAL service stub. It should only be ' +
        'turned off in dev and local dev environments.',
      format: Boolean,
      default: true,
      env: 'DAL_USE_ENTRA_AUTH'
    },
    requestRetries: {
      doc: 'How many times to retry the request to the DAL on 5xx error',
      format: Number,
      default: 3,
      env: 'DAL_REQUEST_RETRIES'
    }
  },
  azure: {
    entra: {
      host: {
        doc: 'The host + protocol for the Entra service',
        format: String,
        default: 'https://login.microsoftonline.com',
        env: 'ENTRA_HOST'
      },
      clientId: {
        doc: 'The client ID for Entra auth for land-grants-api',
        format: String,
        default: '43559562-7ee3-49bc-95ff-55933b1bc2d2',
        env: 'ENTRA_CLIENT_ID'
      },
      tenantId: {
        doc: 'The tenant ID for Entra auth for land-grants-api',
        format: String,
        default: '6f504113-6b64-43f2-ade9-242e05780007',
        env: 'ENTRA_TENANT_ID'
      }
    }
  },
  featureFlags: {
    useDal: {
      doc: 'Use DAL to get additional agreements',
      format: Boolean,
      default: !(isProduction || isLocal),
      env: 'FEATURE_USE_DAL'
    }
  }
})

config.validate({ allowed: 'strict' })

export { config }
