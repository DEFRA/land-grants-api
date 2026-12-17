import { ParcelSupplementsControllerV2 } from '~/src/features/parcel/controllers/2.0.0/parcel-supplements.controller.js'
import { ParcelsControllerV2 } from '~/src/features/parcel/controllers/2.0.0/parcels.controller.js'
import { connectToTestDatabase } from '~/src/tests/db-tests/setup/postgres.js'
import { createResponseCapture } from '~/src/tests/db-tests/setup/utils.js'
import {
  clearCompatibilityMatrix,
  seedCompatibilityMatrix
} from '~/src/tests/db-tests/setup/compatibility-matrix.js'
import { getActionsByLatestVersion } from '~/src/features/actions/queries/2.0.0/getActionsByLatestVersion.query.js'
import { getAgreements } from '~/src/services/dal/index.js'
import { logger } from '~/src/tests/db-tests/setup/testLogger.js'

vi.mock('~/src/services/dal/index.js')
vi.mock(
  '~/src/features/actions/queries/2.0.0/getActionsByLatestVersion.query.js'
)
const mockGetEnabledActions = vi.mocked(getActionsByLatestVersion)
const mockGetAgreements = vi.mocked(getAgreements)

const enabledAction = (code, displayOrder) => ({
  enabled: true,
  display: true,
  code,
  description: `${code} description`,
  applicationUnitOfMeasurement: 'ha',
  payment: { ratePerUnitGbp: 10 },
  semanticVersion: '1.0.0',
  displayOrder,
  rules: []
})

// A parcel of 10.0548 ha, all of it permanent grassland (131), which CLIG3,
// CAGF1, GRH7, GRH8 and GRH11 can all use
const parcelId = 'SD6154-8973'
const parcelHa = 10.0548

const ha = (actionCode, quantity) => ({ actionCode, quantity, unit: 'ha' })
const base = ha('CLIG3', 9)
// Every action selected on the parcel: the base action and the others given
const selected = (...others) => ({ plannedActions: [base, ...others] })

describe('Parcel Supplements Controller 2.0.0', () => {
  const compatibilitySource = 'parcelSupplementsController.db.test'
  let connection

  // Real 2026 rows:
  // - CLIG3 is a base for GRH7, GRH8, GRH10 and GRH11
  // - CLIG3 and CAGF1 can share land; CAGF1 has no row with the supplements
  // - GRH7 and GRH11 can stack (SUPCO); GRH7 and GRH8 cannot
  // - SPM3 is a supplement of CLIG3 and of AGF1
  // SP99 is a supplement of CLIG3 that is not an enabled action; GRH12 is a supplement of a 2025 base only.
  beforeAll(async () => {
    connection = connectToTestDatabase()

    await seedCompatibilityMatrix(
      connection,
      compatibilitySource,
      [
        ['CLIG3', 'GRH7'],
        ['CLIG3', 'GRH8'],
        ['CLIG3', 'GRH10'],
        ['CLIG3', 'GRH11'],
        ['CLIG3', 'SP99'],
        ['CLIG3', 'SPM3'],
        ['AGF1', 'SPM3']
      ],
      { type: 'SUPBAS' }
    )
    await seedCompatibilityMatrix(connection, compatibilitySource, [
      ['CLIG3', 'CAGF1'],
      ['CAGF1', 'CLIG3']
    ])
    await seedCompatibilityMatrix(
      connection,
      compatibilitySource,
      [
        ['GRH7', 'GRH11'],
        ['GRH11', 'GRH7']
      ],
      { type: 'SUPCO' }
    )
    await seedCompatibilityMatrix(
      connection,
      compatibilitySource,
      [['CLIG3', 'GRH12']],
      { type: 'SUPBAS', year: 2025 }
    )
  })

  afterAll(async () => {
    await clearCompatibilityMatrix(connection, compatibilitySource)
    await connection.end()
  })

  beforeEach(() => {
    mockGetAgreements.mockResolvedValue({})
    mockGetEnabledActions.mockResolvedValue(
      ['CLIG3', 'CAGF1', 'GRH7', 'GRH8', 'GRH10', 'GRH11', 'GRH12'].map(
        enabledAction
      )
    )
  })

  const requestSupplements = async (payload) => {
    const { h, getResponse } = createResponseCapture()

    const response = await ParcelSupplementsControllerV2.handler(
      {
        payload: {
          sbi: '106284736',
          parcelId,
          baseActionCode: 'CLIG3',
          plannedActions: [base],
          ...payload
        },
        headers: { 'x-forwarded-authorization': 'defra-id-token' },
        logger,
        server: { postgresDb: connection }
      },
      h
    )

    return getResponse().statusCode ? getResponse() : response
  }

  const byCode = (data) =>
    Object.fromEntries(data.supplements.map((s) => [s.code, s]))

  // A supplement in a successful response
  const supplementOf = async (code, payload) => {
    const { data, statusCode } = await requestSupplements(payload)
    expect(statusCode).toBe(200)
    return byCode(data)[code]
  }

  const availableHa = async (code, payload) =>
    (await supplementOf(code, payload)).availability.value

  test('should return the enabled supplements of the base action for the latest year', async () => {
    const { data, statusCode } = await requestSupplements({})

    expect(statusCode).toBe(200)
    expect(data).toEqual(
      expect.objectContaining({
        message: 'success',
        parcelId: '8973',
        sheetId: 'SD6154',
        baseActionCode: 'CLIG3'
      })
    )
    expect(data.supplements.map((s) => s.code)).toEqual([
      'GRH7',
      'GRH8',
      'GRH10',
      'GRH11'
    ])
    expect(data.supplements[0]).not.toHaveProperty('baseActionCodes')
  })

  describe('availability', () => {
    test('is capped at the base action area', async () => {
      expect(parcelHa).toBeGreaterThan(9)

      const available = await availableHa('GRH7', {})

      expect(available).toBe(9) // the 9 ha of CLIG3, not the 10.0548 ha parcel
    })

    test('shares the land of another action its base action can share with', async () => {
      // CAGF1 can share CLIG3's land, so GRH7 can too, with no row of its own
      const payload = selected(ha('CAGF1', 4))

      const available = await availableHa('GRH7', payload)

      expect(available).toBe(9) // all of CLIG3
    })

    test('shares the land of an existing agreement its base action can share with', async () => {
      mockGetAgreements.mockResolvedValue({
        '8973-SD6154': [
          {
            ...ha('CAGF1', parcelHa),
            startDate: new Date('2025-01-01'),
            endDate: new Date('2099-01-01')
          }
        ]
      })

      const available = await availableHa('GRH7', {})

      expect(available).toBe(9) // all of CLIG3, though CAGF1 covers the parcel
    })

    test('leaves a supplement what another supplement it cannot stack with leaves of the base', async () => {
      // GRH8 must sit within CLIG3 too
      const payload = selected(ha('GRH8', 4))

      const available = await availableHa('GRH7', payload)

      expect(available).toBe(5) // 9 - 4 ha of GRH8 on CLIG3
    })

    test('counts another supplement on the base action, but not an action the base can share with', async () => {
      const payload = selected(ha('GRH8', 4), ha('CAGF1', 4))

      const available = await availableHa('GRH7', payload)

      expect(available).toBe(5) // 9 - 4 ha of GRH8
    })

    test('lets supplements that can stack use the whole base action', async () => {
      const payload = selected(ha('GRH11', 4))

      const available = await availableHa('GRH7', payload)

      expect(available).toBe(9) // GRH11 stacks on GRH7, so all 9 ha of CLIG3
    })

    test('counts a supplement against itself, as /parcels does', async () => {
      const payload = selected(ha('GRH7', 6))

      const available = await availableHa('GRH7', payload)

      expect(available).toBe(3) // 9 - 6 ha of GRH7 already selected
    })

    test('leaves a supplement selected on the whole base action nothing', async () => {
      const payload = selected({ ...ha('GRH7', 9), baseActionCode: 'CLIG3' })

      const grh7 = await supplementOf('GRH7', payload)

      expect(grh7).toEqual(
        expect.objectContaining({
          availability: { unit: 'ha', value: 0 },
          isAvailable: false
        })
      )
    })

    test('makes a supplement unavailable when the others take all of the base action', async () => {
      const { data } = await requestSupplements(selected(ha('GRH7', 9)))

      expect(byCode(data).GRH8).toEqual(
        expect.objectContaining({
          availability: { unit: 'ha', value: 0 },
          isAvailable: false,
          unavailableReason: expect.objectContaining({
            code: 'no-availability'
          })
        })
      )
      // GRH11 can stack on GRH7, so it still has the whole base
      expect(byCode(data).GRH11.availability.value).toBe(9)
    })
  })

  describe('a supplement that must fill its base action', () => {
    beforeEach(() => {
      mockGetEnabledActions.mockResolvedValue([
        enabledAction('CLIG3', 0),
        enabledAction('GRH8', 1),
        {
          ...enabledAction('GRH10', 2),
          rules: [
            {
              name: 'supplement-fills-base-action-area',
              version: '1.0.0',
              description: 'Does it fill its base action?',
              config: {}
            }
          ]
        }
      ])
    })

    test('is available when the whole base action is left for it', async () => {
      const grh10 = await supplementOf('GRH10', {})

      expect(grh10.availability.value).toBe(9)
      expect(grh10.isAvailable).toBe(true)
      expect(grh10.unavailableReason).toBeUndefined()
    })

    test('is unavailable when another supplement takes part of the base action', async () => {
      const payload = selected({ ...ha('GRH8', 4), baseActionCode: 'CLIG3' })

      const grh10 = await supplementOf('GRH10', payload)

      expect(grh10.availability.value).toBe(5)
      expect(grh10.isAvailable).toBe(false)
      expect(grh10.unavailableReason.reason).toBe(
        'GRH10 must be applied to the exact same area as its base action, CLIG3'
      )
    })
  })

  // On 10 ha, CLIG3 on 7 ha and CAGF1 on 3 ha: GRH7 and GRH8 cannot overlap
  // each other, so they have CLIG3's 7 ha between them
  describe('a base action next to another base action', () => {
    test('offers each supplement the whole base action while the other is not selected', async () => {
      const { data } = await requestSupplements({
        plannedActions: [ha('CLIG3', 7), ha('CAGF1', 3)]
      })

      expect(byCode(data).GRH7.availability.value).toBe(7)
      expect(byCode(data).GRH8.availability.value).toBe(7)
    })

    test('offers each supplement what the selection leaves of the base action', async () => {
      const { data } = await requestSupplements({
        plannedActions: [
          ha('CLIG3', 7),
          ha('CAGF1', 3),
          { ...ha('GRH7', 3.5), baseActionCode: 'CLIG3' }
        ]
      })

      expect(byCode(data).GRH7.availability.value).toBe(3.5)
      expect(byCode(data).GRH8.availability.value).toBe(3.5)
    })
  })

  // SPM3 can sit on CLIG3 or on AGF1; each request asks about one of them
  describe('a supplement of several base actions', () => {
    beforeEach(() => {
      mockGetEnabledActions.mockResolvedValue(
        ['CLIG3', 'AGF1', 'GRH7', 'SPM3'].map(enabledAction)
      )
    })

    test('is offered only the area of the base action asked about', async () => {
      const plannedActions = [ha('CLIG3', 4), ha('AGF1', 3)]

      const onClig3 = await availableHa('SPM3', { plannedActions })
      const onAgf1 = await availableHa('SPM3', {
        baseActionCode: 'AGF1',
        plannedActions
      })

      expect(onClig3).toBe(4) // the 4 ha of CLIG3
      expect(onAgf1).toBe(3) // the 3 ha of AGF1
    })

    test('selected on another base action leaves this one alone', async () => {
      // GRH7 and SPM3 cannot overlap, but SPM3 sits on AGF1, not CLIG3
      const payload = {
        plannedActions: [
          ha('CLIG3', 4),
          ha('AGF1', 3),
          { ...ha('SPM3', 3), baseActionCode: 'AGF1' }
        ]
      }

      const available = await availableHa('GRH7', payload)

      expect(available).toBe(4) // the whole 4 ha of CLIG3
    })

    test('selected on this base action takes its share of it', async () => {
      const payload = {
        plannedActions: [
          ha('CLIG3', 4),
          ha('AGF1', 3),
          { ...ha('SPM3', 3), baseActionCode: 'CLIG3' }
        ]
      }

      const available = await availableHa('GRH7', payload)

      expect(available).toBe(1) // 4 - 3 ha of SPM3 on CLIG3
    })

    test('is rejected on a base action it is not a supplement of', async () => {
      const response = await requestSupplements({
        plannedActions: [
          ha('CLIG3', 4),
          ha('AGF1', 3),
          { ...ha('GRH7', 1), baseActionCode: 'AGF1' }
        ]
      })

      expect(response.output.statusCode).toBe(400)
    })
  })

  // The quantities selected are not rejected here: /application/validate checks them
  describe('explanation', () => {
    const withResults = (...plannedActions) => ({
      plannedActions,
      fields: ['actions.results']
    })
    const baseActionSection = (supplement) =>
      supplement.results.explanations.at(-1)

    test('is left out unless the results are asked for', async () => {
      const grh7 = await supplementOf('GRH7', {})

      expect(grh7.results).toBeUndefined()
    })

    test('explains the land parcel as /parcels does, then caps the supplement at its base action', async () => {
      // Arrange: CLIG3 on 5 of the parcel's 10.0548 ha
      const payload = withResults(ha('CLIG3', 5))

      // Act
      const grh7 = await supplementOf('GRH7', payload)

      // Assert: the parcel leaves GRH7 all of it, CLIG3 only 5 ha
      expect(grh7.availability.value).toBe(5)
      expect(grh7.results.explanations.map((section) => section.title)).toEqual(
        expect.arrayContaining([
          'Result',
          'Available area for supplement GRH7 within base action CLIG3'
        ])
      )
      expect(baseActionSection(grh7)).toEqual({
        title: 'Available area for supplement GRH7 within base action CLIG3',
        content: [
          'The available area for GRH7 is 5 ha.',
          'GRH7 is a supplement of CLIG3, which is applied to 5 ha.',
          'The available area for GRH7 cannot be more than the applied area of CLIG3.'
        ]
      })
    })

    test('gives the area reported, after the supplements already selected on the base action', async () => {
      // Arrange: GRH7 takes 2 of CLIG3's 5 ha, which GRH8 cannot stack with
      const payload = withResults(ha('CLIG3', 5), ha('GRH7', 2))

      // Act
      const grh8 = await supplementOf('GRH8', payload)

      // Assert: 5 - 2 = 3 ha of CLIG3 left for GRH8
      expect(grh8.availability.value).toBe(3)
      expect(baseActionSection(grh8).content[0]).toBe(
        'The available area for GRH8 is 3 ha.'
      )
    })
  })

  test('a supplement selected on land its base action shares does not block /parcels', async () => {
    // CAGF1 covers the parcel; CLIG3 and GRH7 are selected on the same land
    mockGetAgreements.mockResolvedValue({
      '8973-SD6154': [
        {
          ...ha('CAGF1', parcelHa),
          startDate: new Date('2025-01-01'),
          endDate: new Date('2099-01-01')
        }
      ]
    })
    const { h, getResponse } = createResponseCapture()

    await ParcelsControllerV2.handler(
      {
        payload: {
          sbi: '106284736',
          parcelIds: [parcelId],
          fields: ['actions'],
          ...selected({ ...ha('GRH7', 9), baseActionCode: 'CLIG3' })
        },
        headers: { 'x-forwarded-authorization': 'defra-id-token' },
        logger,
        server: { postgresDb: connection }
      },
      h
    )

    const { actions } = getResponse().data.parcels[0]
    const clig3 = actions.find((action) => action.code === 'CLIG3')
    expect(clig3.availability.value).toBe(1.0548) // 10.0548 - 9 ha of CLIG3
    expect(clig3.isAvailable).toBe(true)
  })

  test('should not reject the quantity of a selected supplement over the base action', async () => {
    const payload = selected(ha('GRH7', 12))

    const available = await availableHa('GRH7', payload)

    expect(available).toBe(0) // 12 ha of GRH7 doesn't fit, so nothing is left
  })

  test('should leave out supplements that are enabled but not displayed', async () => {
    mockGetEnabledActions.mockResolvedValue(
      ['CLIG3', 'GRH7', 'GRH8', 'GRH10', 'GRH11'].map((code, displayOrder) => ({
        ...enabledAction(code, displayOrder),
        display: code !== 'GRH10'
      }))
    )

    const { data } = await requestSupplements({})

    expect(data.supplements.map((s) => s.code)).toEqual([
      'GRH7',
      'GRH8',
      'GRH11'
    ])
  })

  test('should return no supplements for a base action without any', async () => {
    const { data, statusCode } = await requestSupplements({
      baseActionCode: 'GRH7',
      plannedActions: [ha('GRH7', 1)]
    })

    expect(statusCode).toBe(200)
    expect(data.supplements).toEqual([])
  })
})
