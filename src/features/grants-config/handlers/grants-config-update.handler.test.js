import { processMessage } from './grants-config-update.handler.js'

import { processActionConfigFile } from '~/src/features/grants-config/service/grants-config.service.js'
import { importFileFromBucket } from '~/src/features/grants-config/service/import-file.service.js'
import { isCompatibilityMatrixIngested } from '~/src/features/grants-config/queries/isCompatibilityMatrixIngested.query.js'
import { getEntityByName } from '~/src/features/common/constants/entity_types.js'

vi.mock('~/src/features/grants-config/service/grants-config.service.js')
vi.mock('~/src/features/grants-config/service/import-file.service.js')
vi.mock(
  '~/src/features/grants-config/queries/isCompatibilityMatrixIngested.query.js'
)

function buildMessage({
  grant = 'land-grants',
  version = '0.1.1',
  status = 'active',
  path = 'dev-grants-config-c63f2',
  manifest = [
    'land-grants/0.1.1/actions_config/PA3/pa3-1.0.0.json',
    'land-grants/0.1.1/metadata.json'
  ]
} = {}) {
  return {
    MessageId: 'msg-1',
    Body: JSON.stringify(manifest),
    MessageAttributes: {
      grant: { DataType: 'String', StringValue: grant },
      version: { DataType: 'String', StringValue: version },
      status: { DataType: 'String', StringValue: status },
      path: { DataType: 'String', StringValue: path }
    }
  }
}

describe('processMessage', () => {
  let mockLogger
  let mockS3Client
  let mockDb
  const options = { grantsConfigBucket: 'configs-bucket' }

  beforeEach(() => {
    mockLogger = { info: vi.fn(), error: vi.fn() }
    mockS3Client = {}
    mockDb = {}
    processActionConfigFile.mockResolvedValue(undefined)
    importFileFromBucket.mockResolvedValue(undefined)
    isCompatibilityMatrixIngested.mockResolvedValue(false)
  })

  describe('grant filtering', () => {
    test('processes a message for grant "land-grants"', async () => {
      await processMessage(
        buildMessage(),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(processActionConfigFile).toHaveBeenCalledTimes(1)
    })

    test('skips a message for a different grant', async () => {
      await processMessage(
        buildMessage({ grant: 'example-grant-with-auth' }),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(processActionConfigFile).not.toHaveBeenCalled()
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('grant="example-grant-with-auth"')
      )
    })

    test('skips a message when grant attribute is absent', async () => {
      const noGrantMessage = {
        MessageId: 'msg-no-grant',
        Body: JSON.stringify([
          'land-grants/0.1.1/actions_config/PA3/pa3-1.0.0.json'
        ]),
        MessageAttributes: {
          status: { DataType: 'String', StringValue: 'active' }
        }
      }

      await processMessage(
        noGrantMessage,
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(processActionConfigFile).not.toHaveBeenCalled()
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('grant="undefined"')
      )
    })
  })

  describe('status filtering', () => {
    test('processes a message with status "active"', async () => {
      await processMessage(
        buildMessage({ status: 'active' }),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(processActionConfigFile).toHaveBeenCalledTimes(1)
    })

    test('skips a message with status "draft"', async () => {
      await processMessage(
        buildMessage({ status: 'draft' }),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(processActionConfigFile).not.toHaveBeenCalled()
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('status="draft"')
      )
    })

    test('skips a message with status "none"', async () => {
      await processMessage(
        buildMessage({ status: 'none' }),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(processActionConfigFile).not.toHaveBeenCalled()
    })
  })

  describe('manifest processing', () => {
    test('processes only action config files from the manifest', async () => {
      await processMessage(
        buildMessage(),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(processActionConfigFile).toHaveBeenCalledTimes(1)
      expect(processActionConfigFile).toHaveBeenCalledWith(
        mockLogger,
        mockS3Client,
        mockDb,
        'land-grants/0.1.1/actions_config/PA3/pa3-1.0.0.json',
        'configs-bucket'
      )
    })

    test('skips non-action files in the manifest', async () => {
      await processMessage(
        buildMessage(),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      const calledKeys = processActionConfigFile.mock.calls.map((c) => c[3])
      expect(calledKeys).not.toContain('land-grants/0.1.1/metadata.json')
    })

    test('processes multiple action files in the manifest', async () => {
      const message = buildMessage({
        manifest: [
          'land-grants/0.1.1/actions_config/PA3/pa3-1.0.0.json',
          'land-grants/0.1.1/actions_config/CSAM3/csam3-1.0.0.json',
          'land-grants/0.1.1/metadata.json'
        ]
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(processActionConfigFile).toHaveBeenCalledTimes(2)
    })

    test('processes only the latest version of each action', async () => {
      const message = buildMessage({
        manifest: [
          'land-grants/0.1.1/actions_config/UPL1/upl1-1.0.0.json',
          'land-grants/0.1.1/actions_config/UPL1/upl1-10.0.0.json',
          'land-grants/0.1.1/actions_config/UPL1/upl1-3.1.0.json',
          'land-grants/0.1.1/actions_config/PA3/pa3-1.1.0.json',
          'land-grants/0.1.1/actions_config/PA3/pa3-1.0.0.json',
          'land-grants/0.1.1/actions_config/CSAM3/csam3-1.0.0.json',
          'land-grants/0.1.1/actions_config/OTHER/other.json'
        ]
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      const calledKeys = processActionConfigFile.mock.calls.map((c) => c[3])
      expect(calledKeys).toEqual([
        'land-grants/0.1.1/actions_config/UPL1/upl1-10.0.0.json',
        'land-grants/0.1.1/actions_config/PA3/pa3-1.1.0.json',
        'land-grants/0.1.1/actions_config/CSAM3/csam3-1.0.0.json',
        'land-grants/0.1.1/actions_config/OTHER/other.json'
      ])
    })

    test('does nothing when the manifest has no action files', async () => {
      const message = buildMessage({
        manifest: ['land-grants/0.1.1/metadata.json']
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(processActionConfigFile).not.toHaveBeenCalled()
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('No action config files found')
      )
    })

    test('ignores json files outside actions_config', async () => {
      const message = buildMessage({
        manifest: ['land-grants/0.1.1/actions/PA3/pa3-1.0.0.json']
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(processActionConfigFile).not.toHaveBeenCalled()
      expect(importFileFromBucket).not.toHaveBeenCalled()
    })

    test('routes actions/actions_eligibility.csv to the actions csv service as actions_eligibility', async () => {
      const key = 'land-grants/0.1.1/actions/actions_eligibility.csv'
      const message = buildMessage({
        manifest: [key, 'land-grants/0.1.1/metadata.json']
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(importFileFromBucket).toHaveBeenCalledWith(
        mockLogger,
        mockS3Client,
        key,
        'configs-bucket',
        getEntityByName('actions_eligibility')
      )
    })

    test('imports compatibility_matrix/compatibility_matrix_*.csv tagged with its filename', async () => {
      const key =
        'land-grants/0.1.1/compatibility_matrix/compatibility_matrix_0.1.0.csv'
      const message = buildMessage({
        manifest: [key, 'land-grants/0.1.1/metadata.json']
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(importFileFromBucket).toHaveBeenCalledTimes(1)
      expect(importFileFromBucket).toHaveBeenCalledWith(
        mockLogger,
        mockS3Client,
        key,
        'configs-bucket',
        getEntityByName('compatibility_matrix'),
        'compatibility_matrix_0.1.0.csv'
      )
      expect(processActionConfigFile).not.toHaveBeenCalled()
    })

    test('skips a compatibility matrix file that has already been ingested', async () => {
      isCompatibilityMatrixIngested.mockResolvedValue(true)
      const key =
        'land-grants/0.1.2/compatibility_matrix/compatibility_matrix_0.1.0.csv'

      await processMessage(
        buildMessage({ manifest: [key] }),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(isCompatibilityMatrixIngested).toHaveBeenCalledWith(
        mockLogger,
        mockDb,
        'compatibility_matrix_0.1.0.csv'
      )
      expect(importFileFromBucket).not.toHaveBeenCalled()
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining(
          'compatibility_matrix_0.1.0.csv has already been ingested'
        )
      )
    })

    test('does not import the compatibility matrix when the ingested check fails', async () => {
      isCompatibilityMatrixIngested.mockRejectedValue(new Error('db down'))
      const key =
        'land-grants/0.1.1/compatibility_matrix/compatibility_matrix_0.1.0.csv'

      await expect(
        processMessage(
          buildMessage({ manifest: [key] }),
          mockS3Client,
          mockDb,
          mockLogger,
          options
        )
      ).rejects.toThrow('db down')

      expect(importFileFromBucket).not.toHaveBeenCalled()
    })

    test('ignores csv files in compatibility_matrix that do not match the naming pattern', async () => {
      const message = buildMessage({
        manifest: ['land-grants/0.1.1/compatibility_matrix/notes.csv']
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(importFileFromBucket).not.toHaveBeenCalled()
    })

    // Only the eligibility file creates actions rows, and an action config can only update one
    test('applies actions/actions_eligibility.csv before the action configs', async () => {
      const message = buildMessage({
        manifest: [
          'land-grants/0.1.1/actions/actions_eligibility.csv',
          'land-grants/0.1.1/actions_config/PA3/pa3-1.0.0.json'
        ]
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(importFileFromBucket.mock.invocationCallOrder[0]).toBeLessThan(
        processActionConfigFile.mock.invocationCallOrder[0]
      )
    })

    // Includes the eligibility file's earlier names, which an older release may still carry
    test.each([
      'action_sssi_hf_mapping.csv',
      'actions_mapping.csv',
      'actions_sidedness.csv',
      'actions_unknown.csv'
    ])('ignores the unrecognised csv actions/%s', async (fileName) => {
      const message = buildMessage({
        manifest: [`land-grants/0.1.1/actions/${fileName}`]
      })

      await processMessage(message, mockS3Client, mockDb, mockLogger, options)

      expect(importFileFromBucket).not.toHaveBeenCalled()
    })

    test('logs the version from message attributes', async () => {
      await processMessage(
        buildMessage({ version: '0.1.1' }),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('version="0.1.1"')
      )
    })
  })

  describe('logging', () => {
    test('logs a received message by its id, not its full contents', async () => {
      await processMessage(
        buildMessage(),
        mockS3Client,
        mockDb,
        mockLogger,
        options
      )

      expect(mockLogger.info).toHaveBeenCalledWith(
        'Received SQS grants-config-broker message: msg-1'
      )
    })
  })
})
