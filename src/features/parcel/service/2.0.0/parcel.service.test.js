import { getActionsForParcel } from './parcel.service.js'
import { getUnitByActionCode } from '~/src/features/common/helpers/action-unit.js'
import {
  areaActionsTransformer,
  sizeTransformer
} from '~/src/features/parcel/transformers/parcelActions.transformer.js'
import { actionTransformer } from '~/src/features/parcel/transformers/2.0.0/parcelActions.transformer.js'
import { findMaximumAvailableArea } from '~/src/features/available-area/availableArea.js'
import { calculateAvailableLength } from '~/src/features/available-length/availableLength.js'
import { getLandParcelBoundary } from '~/src/features/parcel/queries/getParcelBoundary.query.js'
import { getSidednessByActionCode } from '~/src/features/actions/queries/getSidednessByActionCode.query.js'
import { formatExplanationSections } from '~/src/features/available-area/explanations.js'
import { formatLengthExplanationSections } from '~/src/features/available-length/explanations.js'
import {
  BOTH_SIDES,
  SINGLE_SIDE
} from '~/src/features/common/constants/sidedness.js'
import { getAvailableAreaDataRequirements } from '~/src/features/available-area/availableAreaDataRequirements.js'
import { mergeAgreementsTransformer } from '~/src/features/agreements/transformers/agreements.transformer.js'
import { runParcelRules } from '~/src/features/parcel/service/2.0.0/parcel-rules.service.js'

const sbi = '800000001'

vi.mock(
  '~/src/features/parcel/transformers/parcelActions.transformer.js',
  async (importOriginal) => {
    const actual = await importOriginal()
    return {
      ...actual,
      areaActionsTransformer: vi.fn(),
      sizeTransformer: vi.fn()
    }
  }
)
vi.mock('~/src/features/parcel/transformers/2.0.0/parcelActions.transformer.js')
vi.mock('~/src/features/available-area/availableArea.js')
vi.mock('~/src/features/available-length/availableLength.js')
vi.mock('~/src/features/parcel/queries/getParcelBoundary.query.js')
vi.mock('~/src/features/actions/queries/getSidednessByActionCode.query.js')
vi.mock('~/src/features/available-area/explanations.js')
vi.mock('~/src/features/available-length/explanations.js')
vi.mock('~/src/features/available-area/availableAreaDataRequirements.js')
vi.mock('~/src/features/agreements/transformers/agreements.transformer.js')
vi.mock('~/src/features/parcel/service/2.0.0/parcel-rules.service.js')

// The two views of enabled-action config that a request works out once,
// as parcels.controller builds them
const prepared = (enabledActions) => ({
  displayedActions: enabledActions.filter((a) => a.display),
  unitByActionCode: getUnitByActionCode(enabledActions)
})

describe('Parcel Service 2.0.0', () => {
  const mockLogger = {
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn()
  }

  describe('getActionsForParcel', () => {
    let mockParcel
    let mockPayload
    let mockEnabledActionsForParcel
    let mockRequest
    let mockCompatibilityCheckFn

    // Second argument of the actionTransformer call for that action code:
    // the availability the service worked out for it
    const actionAvailabilityFor = (code) => {
      const [, actionAvailability] = actionTransformer.mock.calls.find(
        ([action]) => action.code === code
      )
      return actionAvailability
    }

    // The warning reads the transformed action, so carry the reason through
    const passUnavailableReasonThrough = () =>
      actionTransformer.mockImplementation((action, calculation) => ({
        code: action.code,
        description: action.description,
        unavailableReason: calculation?.unavailableReason
      }))

    beforeEach(() => {
      vi.clearAllMocks()

      mockParcel = {
        parcel_id: '9238',
        sheet_id: 'SX0679',
        area_sqm: 100000
      }

      mockPayload = {
        fields: ['size', 'actions'],
        plannedActions: [],
        sbi
      }

      mockEnabledActionsForParcel = [
        {
          applicationUnitOfMeasurement: 'ha',
          code: 'UPL1',
          description: 'Action 1',
          display: true
        },
        {
          applicationUnitOfMeasurement: 'ha',
          code: 'UPL2',
          description: 'Action 2',
          display: false
        },
        {
          applicationUnitOfMeasurement: 'sqm',
          code: 'HEF1',
          description: 'Action 3',
          display: true
        }
      ]

      mockRequest = {
        server: { postgresDb: {} },
        logger: mockLogger
      }

      mockCompatibilityCheckFn = vi.fn()

      mergeAgreementsTransformer.mockReturnValue([])
      areaActionsTransformer.mockReturnValue([])
      sizeTransformer.mockImplementation((value) => ({ unit: 'ha', value }))
      getAvailableAreaDataRequirements.mockResolvedValue({
        landCoverToString: 'grass'
      })
      findMaximumAvailableArea.mockReturnValue({
        context: {},
        availableAreaSqm: 5000,
        totalValidLandCoverSqm: 5000,
        feasible: true
      })
      formatExplanationSections.mockReturnValue([])
      actionTransformer.mockImplementation((action) => ({
        code: action.code,
        description: action.description
      }))
      runParcelRules.mockResolvedValue({ passed: true, results: [] })
    })

    test('should return parcelId and sheetId', async () => {
      const result = await getActionsForParcel(
        mockParcel,
        { ...mockPayload, fields: [] },
        false,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(result).toEqual({
        parcelId: '9238',
        sheetId: 'SX0679'
      })
    })

    test('should include size when size field is requested', async () => {
      const result = await getActionsForParcel(
        mockParcel,
        { ...mockPayload, fields: ['size'] },
        false,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(result.size).toEqual({ unit: 'ha', value: 10 })
    })

    test('should only process actions with display=true', async () => {
      await getActionsForParcel(
        mockParcel,
        mockPayload,
        false,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      // UPL2 has display=false and is skipped; UPL1 (ha) and HEF1 (sqm) both
      // go through AAC since both are area-unit actions.
      expect(getAvailableAreaDataRequirements).toHaveBeenCalledTimes(2)
      expect(getAvailableAreaDataRequirements).toHaveBeenCalledWith(
        'UPL1',
        'SX0679',
        '9238',
        [],
        mockRequest.server.postgresDb,
        mockRequest.logger,
        expect.any(Map)
      )
      expect(getAvailableAreaDataRequirements).toHaveBeenCalledWith(
        'HEF1',
        'SX0679',
        '9238',
        [],
        mockRequest.server.postgresDb,
        mockRequest.logger,
        expect.any(Map)
      )
    })

    test('should not run through AACs for non-area-unit actions (e.g. count)', async () => {
      await getActionsForParcel(
        mockParcel,
        mockPayload,
        false,
        prepared([
          {
            applicationUnitOfMeasurement: 'count',
            code: 'WBD1',
            description: 'Manage ponds',
            display: true
          }
        ]),
        mockCompatibilityCheckFn,
        mockRequest,
        'token'
      )

      expect(getAvailableAreaDataRequirements).not.toHaveBeenCalled()
    })

    test("should share one parcel data cache across the parcel's actions", async () => {
      await getActionsForParcel(
        mockParcel,
        mockPayload,
        false,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      const caches = getAvailableAreaDataRequirements.mock.calls.map(
        ([, , , , , , cache]) => cache
      )
      expect(caches.length).toBeGreaterThan(1)
      expect(new Set(caches).size).toBe(1)
    })

    test('should return the actions in the order they are displayed, however long each takes', async () => {
      const preparedActions = prepared(mockEnabledActionsForParcel)
      const [firstCode] = preparedActions.displayedActions.map((a) => a.code)
      getAvailableAreaDataRequirements.mockImplementation(
        (code) =>
          new Promise((resolve) => {
            setTimeout(
              () => resolve({ landCoverToString: 'grass' }),
              code === firstCode ? 20 : 0
            )
          })
      )

      const result = await getActionsForParcel(
        mockParcel,
        mockPayload,
        false,
        preparedActions,
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(result.actions.map((a) => a.code)).toEqual(
        preparedActions.displayedActions.map((a) => a.code)
      )
    })

    test('should not share the parcel data cache between requests', async () => {
      const request = () =>
        getActionsForParcel(
          mockParcel,
          mockPayload,
          false,
          prepared([mockEnabledActionsForParcel[0]]),
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

      await request()
      await request()

      const [first, second] = getAvailableAreaDataRequirements.mock.calls.map(
        ([, , , , , , cache]) => cache
      )
      expect(first).not.toBe(second)
    })

    test('should run building (sqm) actions through AACs', async () => {
      await getActionsForParcel(
        mockParcel,
        mockPayload,
        false,
        prepared([mockEnabledActionsForParcel[2]]),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(getAvailableAreaDataRequirements).toHaveBeenCalledTimes(1)
      expect(getAvailableAreaDataRequirements).toHaveBeenCalledWith(
        'HEF1',
        'SX0679',
        '9238',
        [],
        mockRequest.server.postgresDb,
        mockRequest.logger,
        expect.any(Map)
      )
    })

    describe('an area cap', () => {
      const withCap = (availableAreaCapSqm) => ({
        ...prepared(mockEnabledActionsForParcel),
        availableAreaCapSqm
      })

      const run = (availableAreaCapSqm) =>
        getActionsForParcel(
          mockParcel,
          mockPayload,
          false,
          withCap(availableAreaCapSqm),
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

      test('holds an action to its cap when the parcel leaves it more', async () => {
        await run({ UPL1: 2000 })

        expect(actionAvailabilityFor('UPL1')).toEqual(
          expect.objectContaining({
            availableAreaSqm: 2000,
            availableAreaHectares: 0.2
          })
        )
      })

      test('leaves an action the parcel leaves less than its cap as it is', async () => {
        await run({ UPL1: 9000 })

        expect(actionAvailabilityFor('UPL1').availableAreaSqm).toBe(5000)
      })

      test('leaves an action without a cap as it is', async () => {
        await run({ UPL1: 2000 })

        expect(actionAvailabilityFor('HEF1').availableAreaSqm).toBe(5000)
      })

      test('explains the parcel result before the cap, then adds the cap section', async () => {
        const parcelSection = { title: 'Result', content: ['From the parcel'] }
        formatExplanationSections.mockReturnValue([parcelSection])
        const capSection = { title: 'Cap', content: ['Capped'] }
        const prepared = {
          ...withCap({ UPL1: 2000 }),
          areaCapExplanations: { UPL1: vi.fn(() => capSection) }
        }

        await getActionsForParcel(
          mockParcel,
          mockPayload,
          true,
          prepared,
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

        expect(formatExplanationSections).toHaveBeenCalledWith(
          {},
          expect.objectContaining({
            targetAction: 'UPL1',
            availableAreaSqm: 5000
          })
        )
        expect(prepared.areaCapExplanations.UPL1).toHaveBeenCalledWith(5000)
        expect(actionAvailabilityFor('UPL1').explanations).toEqual([
          parcelSection,
          capSection
        ])
        expect(actionAvailabilityFor('HEF1').explanations).toEqual([
          parcelSection
        ])
      })

      test('holds an action to a cap of nothing', async () => {
        await run({ UPL1: 0 })

        expect(actionAvailabilityFor('UPL1')).toEqual(
          expect.objectContaining({
            availableAreaSqm: 0,
            availableAreaHectares: 0
          })
        )
      })
    })

    test.each([
      ['building (sqm)', 2],
      ['hectare', 0]
    ])(
      'should still include a %s action with zero available area, so grants-ui sees the recomputed figure rather than a stale one',
      async (_description, actionIndex) => {
        findMaximumAvailableArea.mockReturnValue({
          context: {},
          availableAreaSqm: 0,
          totalValidLandCoverSqm: 0,
          feasible: true
        })

        const result = await getActionsForParcel(
          mockParcel,
          mockPayload,
          false,
          prepared([mockEnabledActionsForParcel[actionIndex]]),
          mockCompatibilityCheckFn,
          mockRequest,
          'token'
        )

        expect(actionTransformer).toHaveBeenCalled()
        expect(result.actions).toHaveLength(1)
      }
    )

    test('should include sqm-configured (e.g. building) actions as area demand alongside hectare actions', async () => {
      const plannedActions = [
        {
          actionCode: 'HEF1',
          quantity: 100,
          unit: 'sqm',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2020-01-01')
        },
        {
          actionCode: 'UPL1',
          quantity: 2,
          unit: 'ha',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2020-01-01')
        }
      ]
      mergeAgreementsTransformer.mockReturnValue(plannedActions)
      areaActionsTransformer.mockReturnValue([
        { actionCode: 'HEF1', areaSqm: 100 },
        { actionCode: 'UPL1', areaSqm: 20000 }
      ])

      await getActionsForParcel(
        mockParcel,
        { ...mockPayload, plannedActions },
        false,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        'token'
      )

      // Computing UPL1's (ha) available area now also considers the
      // existing HEF1 (sqm) agreement as area demand - the AAC's own
      // land-cover eligibility decides whether they actually compete.
      expect(areaActionsTransformer).toHaveBeenCalledWith(plannedActions)
    })

    test('should exclude configured non-area (count) actions from area demand', async () => {
      const plannedActions = [
        {
          actionCode: 'WBD1',
          quantity: 2,
          unit: 'count',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2020-01-01')
        },
        {
          actionCode: 'UPL1',
          quantity: 100,
          unit: 'sqm',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2020-01-01')
        }
      ]
      mergeAgreementsTransformer.mockReturnValue(plannedActions)
      areaActionsTransformer.mockReturnValue([
        { actionCode: 'UPL1', areaSqm: 100 }
      ])

      const enabledActionsWithCount = [
        mockEnabledActionsForParcel[0],
        {
          applicationUnitOfMeasurement: 'count',
          code: 'WBD1',
          description: 'Manage ponds',
          display: true
        }
      ]

      await getActionsForParcel(
        mockParcel,
        { ...mockPayload, plannedActions },
        false,
        prepared(enabledActionsWithCount),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(areaActionsTransformer).toHaveBeenCalledTimes(1)
      expect(areaActionsTransformer).toHaveBeenCalledWith([plannedActions[1]])

      expect(getAvailableAreaDataRequirements).toHaveBeenCalledTimes(1)
      expect(getAvailableAreaDataRequirements).toHaveBeenCalledWith(
        'UPL1',
        'SX0679',
        '9238',
        [{ actionCode: 'UPL1', areaSqm: 100 }],
        mockRequest.server.postgresDb,
        mockRequest.logger,
        expect.any(Map)
      )

      expect(findMaximumAvailableArea).toHaveBeenCalledTimes(1)
      expect(findMaximumAvailableArea).toHaveBeenCalledWith(
        'UPL1',
        [{ actionCode: 'UPL1', areaSqm: 100 }],
        mockCompatibilityCheckFn,
        {
          landCoverToString: 'grass',
          actionCodesOnParcel: new Set(['WBD1', 'UPL1'])
        }
      )
    })

    test('should judge an agreement by its own unit when its action code has no enabled-action config', async () => {
      const plannedActions = [
        {
          actionCode: 'LEGACY_AREA',
          quantity: 100,
          unit: 'sqm',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2020-01-01')
        },
        {
          actionCode: 'LEGACY_HECTARES',
          quantity: 2,
          unit: 'ha',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2020-01-01')
        },
        {
          actionCode: 'LEGACY_LENGTH',
          quantity: 500,
          unit: 'm',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2020-01-01')
        }
      ]
      mergeAgreementsTransformer.mockReturnValue(plannedActions)
      areaActionsTransformer.mockReturnValue([
        { actionCode: 'LEGACY_AREA', areaSqm: 100 }
      ])

      await getActionsForParcel(
        mockParcel,
        { ...mockPayload, plannedActions },
        false,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(areaActionsTransformer).toHaveBeenCalledWith([
        plannedActions[0],
        plannedActions[1]
      ])
    })

    test('should include actions in the response when actions field is requested', async () => {
      const result = await getActionsForParcel(
        mockParcel,
        mockPayload,
        false,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(result.actions).toEqual([
        { code: 'UPL1', description: 'Action 1', hasSupplements: false },
        { code: 'HEF1', description: 'Action 3', hasSupplements: false }
      ])
    })

    test('should set hasSupplements on the actions that have supplements', async () => {
      const result = await getActionsForParcel(
        mockParcel,
        mockPayload,
        false,
        {
          ...prepared(mockEnabledActionsForParcel),
          actionCodesWithSupplements: new Set(['UPL1'])
        },
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(result.actions).toEqual([
        { code: 'UPL1', description: 'Action 1', hasSupplements: true },
        { code: 'HEF1', description: 'Action 3', hasSupplements: false }
      ])
    })

    test('should pass showActionResults through to actionTransformer', async () => {
      await getActionsForParcel(
        mockParcel,
        mockPayload,
        true,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(actionTransformer).toHaveBeenCalledWith(
        mockEnabledActionsForParcel[0],
        expect.objectContaining({ availableAreaSqm: 5000 }),
        true
      )
    })

    test('should default showActionResults to false when omitted', async () => {
      await getActionsForParcel(
        mockParcel,
        mockPayload,
        undefined,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        []
      )

      expect(actionTransformer).toHaveBeenCalledWith(
        mockEnabledActionsForParcel[0],
        expect.objectContaining({ availableAreaSqm: 5000 }),
        undefined
      )
    })

    test('should merge passed-in existing agreements with planned actions', async () => {
      const upl1 = {
        actionCode: 'UPL1',
        unit: 'ha',
        quantity: 0.5,
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31')
      }

      await getActionsForParcel(
        mockParcel,
        mockPayload,
        undefined,
        prepared(mockEnabledActionsForParcel),
        mockCompatibilityCheckFn,
        mockRequest,
        [upl1]
      )

      expect(mergeAgreementsTransformer).toHaveBeenCalledWith([upl1], [])
    })

    describe('area availability', () => {
      test('should not report a reason when the calculation is feasible', async () => {
        await getActionsForParcel(
          mockParcel,
          mockPayload,
          false,
          prepared(mockEnabledActionsForParcel),
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

        const actionAvailability = actionAvailabilityFor('UPL1')

        expect(actionAvailability.unavailableReason).toBeUndefined()
      })

      describe('when the existing actions do not fit the parcel', () => {
        // Two existing actions the LP could not arrange on the parcel's land covers
        const infeasibleResult = {
          context: {
            existingActions: [
              { actionCode: 'CMOR1', areaSqm: 32000 },
              { actionCode: 'UPL1', areaSqm: 26300 }
            ]
          },
          availableAreaSqm: 0,
          totalValidLandCoverSqm: 41200,
          feasible: false
        }

        test('should still return every displayed action', async () => {
          findMaximumAvailableArea.mockReturnValue(infeasibleResult)

          const result = await getActionsForParcel(
            mockParcel,
            mockPayload,
            false,
            prepared(mockEnabledActionsForParcel),
            mockCompatibilityCheckFn,
            mockRequest,
            []
          )

          expect(result.actions).toEqual([
            { code: 'UPL1', description: 'Action 1', hasSupplements: false },
            { code: 'HEF1', description: 'Action 3', hasSupplements: false }
          ])
        })

        test('should report why the existing actions do not fit', async () => {
          findMaximumAvailableArea.mockReturnValue(infeasibleResult)

          await getActionsForParcel(
            mockParcel,
            mockPayload,
            false,
            prepared(mockEnabledActionsForParcel),
            mockCompatibilityCheckFn,
            mockRequest,
            []
          )

          const actionAvailability = actionAvailabilityFor('UPL1')

          expect(actionAvailability.unavailableReason).toEqual({
            code: 'existing-actions-do-not-fit',
            reason:
              'Your existing actions do not fit on this land parcel. Please contact the RPA to resolve this.',
            metadata: {
              existingActions: [
                { actionCode: 'CMOR1', areaHa: 3.2 },
                { actionCode: 'UPL1', areaHa: 2.63 }
              ]
            }
          })
        })

        test('should warn once, naming the parcel and every action affected', async () => {
          findMaximumAvailableArea.mockReturnValue(infeasibleResult)
          passUnavailableReasonThrough()

          await getActionsForParcel(
            mockParcel,
            mockPayload,
            false,
            prepared(mockEnabledActionsForParcel),
            mockCompatibilityCheckFn,
            mockRequest,
            []
          )

          expect(mockLogger.warn).toHaveBeenCalledTimes(1)
          const [, message] = mockLogger.warn.mock.calls[0]
          expect(message).toContain('sheetId=SX0679')
          expect(message).toContain('parcelId=9238')
          expect(message).toContain('actionCodes=UPL1,HEF1')
        })
      })
    })

    describe('linear actions', () => {
      const bnd1 = {
        applicationUnitOfMeasurement: 'm',
        code: 'BND1',
        description: 'Maintain dry stone walls',
        display: true
      }
      const bnd2 = { ...bnd1, code: 'BND2', description: 'Maintain hedgerows' }

      // Every request also carries an area action, as a real parcel would
      const requestActions = (actions) =>
        getActionsForParcel(
          mockParcel,
          mockPayload,
          false,
          prepared([...actions, mockEnabledActionsForParcel[0]]),
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

      // What calculateAvailableLength reports, varied only where a test cares
      const lengthResult = (overrides = {}) => ({
        availableLength: 240,
        boundaryLengthMeters: 1800,
        incompatibleLengthMeters: 1560,
        feasible: true,
        incompatibleActions: [],
        ...overrides
      })

      const sidednessByActionCode = { BND1: 'both-sides', BND2: 'single-side' }

      beforeEach(() => {
        getLandParcelBoundary.mockResolvedValue({
          boundaryLengthMeters: 1800
        })
        getSidednessByActionCode.mockResolvedValue(sidednessByActionCode)
        calculateAvailableLength.mockReturnValue(lengthResult())
        formatLengthExplanationSections.mockReturnValue([])
      })

      test('should report the available length', async () => {
        await requestActions([bnd1])

        expect(actionTransformer).toHaveBeenCalledWith(
          bnd1,
          expect.objectContaining({ availableLength: 240 }),
          false
        )
      })

      test('should read the parcel boundary once however many linear actions there are', async () => {
        await requestActions([bnd1, bnd2])

        expect(getLandParcelBoundary).toHaveBeenCalledTimes(1)
        expect(getLandParcelBoundary).toHaveBeenCalledWith(
          'SX0679',
          '9238',
          mockRequest.server.postgresDb,
          mockLogger
        )
      })

      test('should not read the parcel boundary when nothing displayed is measured in metres', async () => {
        await requestActions([])

        expect(getLandParcelBoundary).not.toHaveBeenCalled()
      })

      test('should deduct only the existing actions measured in metres', async () => {
        mergeAgreementsTransformer.mockReturnValue([
          { actionCode: 'BND2', quantity: 300, unit: 'm' },
          { actionCode: 'UPL1', quantity: 2, unit: 'ha' }
        ])

        await requestActions([bnd1])

        expect(calculateAvailableLength).toHaveBeenCalledWith(
          'BND1',
          [{ actionCode: 'BND2', billedLengthMeters: 300 }],
          expect.anything()
        )
      })

      test('should give the calculation the compatibility, the perimeter and the sidedness', async () => {
        await requestActions([bnd1])

        expect(calculateAvailableLength).toHaveBeenCalledWith(
          'BND1',
          expect.anything(),
          {
            compatibilityCheckFn: mockCompatibilityCheckFn,
            boundaryLengthMeters: 1800,
            sidednessByActionCode
          }
        )
      })

      test('should leave a linear action unrestricted when the boundary cannot be read', async () => {
        getLandParcelBoundary.mockResolvedValue(null)

        await requestActions([bnd1])

        expect(calculateAvailableLength).not.toHaveBeenCalled()
        expect(actionTransformer).toHaveBeenCalledWith(bnd1, undefined, false)
      })

      describe('explanations', () => {
        // As the formatter would return them, cut down to one section
        const explanations = [
          { title: 'Parcel boundary', content: ['Parcel boundary: 1800 m'] }
        ]

        test('should explain the available length the calculation reported, for the action applied for and its sidedness', async () => {
          await requestActions([bnd2])

          expect(formatLengthExplanationSections).toHaveBeenCalledWith(
            lengthResult(),
            { targetAction: 'BND2', targetSidedness: SINGLE_SIDE }
          )
        })

        test('should explain a linear action with no sidedness as both-sides', async () => {
          const hrw1 = {
            ...bnd1,
            code: 'HRW1',
            description: 'Manage hedgerows'
          }

          await requestActions([hrw1])

          expect(formatLengthExplanationSections).toHaveBeenCalledWith(
            lengthResult(),
            { targetAction: 'HRW1', targetSidedness: BOTH_SIDES }
          )
        })

        test('should report the explanation alongside the available length', async () => {
          formatLengthExplanationSections.mockReturnValue(explanations)

          await requestActions([bnd1])

          const actionAvailability = actionAvailabilityFor('BND1')

          expect(actionAvailability.explanations).toEqual(explanations)
        })

        test('should report the explanation when existing actions do not fit the boundary', async () => {
          calculateAvailableLength.mockReturnValue(
            lengthResult({
              availableLength: 0,
              boundaryLengthMeters: 1120,
              incompatibleLengthMeters: 1121,
              feasible: false,
              incompatibleActions: [
                { actionCode: 'BND2', billedLengthMeters: 1121 }
              ]
            })
          )
          formatLengthExplanationSections.mockReturnValue(explanations)

          await requestActions([bnd1])

          const actionAvailability = actionAvailabilityFor('BND1')

          expect(actionAvailability.explanations).toEqual(explanations)
        })
      })

      describe('sidedness', () => {
        test('should read sidedness once however many linear actions there are', async () => {
          await requestActions([bnd1, bnd2])

          expect(getSidednessByActionCode).toHaveBeenCalledTimes(1)
        })

        test('should read the sidedness of every displayed linear action and every existing action measured in metres', async () => {
          mergeAgreementsTransformer.mockReturnValue([
            { actionCode: 'CHRW2', quantity: 300, unit: 'm' },
            { actionCode: 'UPL1', quantity: 2, unit: 'ha' }
          ])

          await requestActions([bnd1, bnd2])

          const [requestedCodes, db, logger] =
            getSidednessByActionCode.mock.calls[0]

          expect({ codes: new Set(requestedCodes), db, logger }).toEqual({
            codes: new Set(['BND1', 'BND2', 'CHRW2']),
            db: mockRequest.server.postgresDb,
            logger: mockLogger
          })
        })

        test('should not read sidedness when nothing displayed is measured in metres', async () => {
          await requestActions([])

          expect(getSidednessByActionCode).not.toHaveBeenCalled()
        })

        test('should not read sidedness when the boundary cannot be read', async () => {
          getLandParcelBoundary.mockResolvedValue(null)

          await requestActions([bnd1])

          expect(getSidednessByActionCode).not.toHaveBeenCalled()
        })

        test('should fail the request rather than guess when sidedness cannot be read', async () => {
          getSidednessByActionCode.mockRejectedValue(new Error('SELECT failed'))

          await expect(requestActions([bnd1])).rejects.toThrow('SELECT failed')
        })
      })

      describe('availability', () => {
        const bnd1WithMinimum = {
          ...bnd1,
          rules: [
            {
              name: 'minimum-length',
              description: 'Is the applied for length at least 20 m?',
              config: { minimumLengthM: 20 }
            }
          ]
        }

        describe('when existing actions exceed the boundary', () => {
          beforeEach(() => {
            calculateAvailableLength.mockReturnValue(
              lengthResult({
                availableLength: 0,
                boundaryLengthMeters: 1120,
                incompatibleLengthMeters: 1121,
                feasible: false,
                incompatibleActions: [
                  { actionCode: 'BND2', billedLengthMeters: 1121 }
                ]
              })
            )
          })

          test('should report that existing actions do not fit, naming them', async () => {
            await requestActions([bnd1])

            const actionAvailability = actionAvailabilityFor('BND1')

            expect(actionAvailability.unavailableReason).toEqual({
              code: 'existing-actions-do-not-fit',
              reason:
                'Your existing actions do not fit on the available length for this land parcel. Please contact the RPA to resolve this.',
              metadata: {
                existingActions: [
                  { actionCode: 'BND2', billedLengthMeters: 1121 }
                ]
              }
            })
          })

          test('should warn that existing actions do not fit', async () => {
            passUnavailableReasonThrough()

            await requestActions([bnd1])

            const [, message] = mockLogger.warn.mock.calls[0]

            expect(message).toContain('actionCodes=BND1')
          })

          test('should report existing actions not fitting ahead of a parcel too short for the action', async () => {
            calculateAvailableLength.mockReturnValue(
              lengthResult({
                availableLength: 0,
                boundaryLengthMeters: 15,
                incompatibleLengthMeters: 16,
                feasible: false
              })
            )

            await requestActions([bnd1WithMinimum])

            const actionAvailability = actionAvailabilityFor('BND1')

            expect(actionAvailability.unavailableReason.code).toBe(
              'existing-actions-do-not-fit'
            )
          })
        })

        describe('when the action has a minimum length', () => {
          // An available action, so its rules run
          beforeEach(() => {
            actionTransformer.mockImplementation((action) => ({
              code: action.code,
              description: action.description,
              isAvailable: true
            }))
          })

          test('should leave the minimum to the rules, handing them the length it calculated', async () => {
            const availableLength = lengthResult({ availableLength: 12 })
            calculateAvailableLength.mockReturnValue(availableLength)

            await requestActions([bnd1WithMinimum])

            expect(actionAvailabilityFor('BND1').unavailableReason).toBe(
              undefined
            )
            expect(runParcelRules).toHaveBeenCalledWith(
              bnd1WithMinimum,
              [],
              expect.objectContaining({ availableLength })
            )
          })

          test('should report the failed minimum-length rule as the reason', async () => {
            runParcelRules.mockImplementation((action) =>
              Promise.resolve(
                action.code === 'BND1'
                  ? {
                      passed: false,
                      results: [
                        {
                          name: 'minimum-length',
                          description:
                            'Is the applied for length at least 20 m?',
                          passed: false,
                          reason:
                            'The minimum allowable length for this action (20 m) is more than the available length for this land parcel (12 m)',
                          explanations: []
                        }
                      ]
                    }
                  : { passed: true, results: [] }
              )
            )

            const result = await requestActions([bnd1WithMinimum])

            const bnd1Result = result.actions.find((a) => a.code === 'BND1')
            expect(bnd1Result.isAvailable).toBe(false)
            expect(bnd1Result.unavailableReason).toEqual(
              expect.objectContaining({
                code: 'rule-failed',
                reason:
                  'The minimum allowable length for this action (20 m) is more than the available length for this land parcel (12 m)'
              })
            )
          })

          test('should hand the rules no length for an area action', async () => {
            await requestActions([])

            const [, , context] = runParcelRules.mock.calls[0]

            expect(context.availableLength).toBeUndefined()
          })
        })

        describe('when the action has no minimum length', () => {
          test('should leave the action available at zero when the existing actions fill the boundary exactly', async () => {
            calculateAvailableLength.mockReturnValue(
              lengthResult({
                availableLength: 0,
                incompatibleLengthMeters: 1800,
                incompatibleActions: [
                  { actionCode: 'BND2', billedLengthMeters: 1800 }
                ]
              })
            )

            await requestActions([bnd1])

            const actionAvailability = actionAvailabilityFor('BND1')

            expect(actionAvailability.unavailableReason).toBeUndefined()
          })
        })
      })
    })

    describe('parcel rules', () => {
      const failedRulesResult = {
        passed: false,
        results: [
          {
            name: 'sssi-consent-required',
            description: 'Is consent needed from Natural England?',
            passed: false,
            reason: 'Consent is needed from Natural England',
            explanations: [{ title: 'SSSI', lines: ['Parcel is in an SSSI'] }]
          },
          {
            name: 'parcel-has-intersection-with-data-layer',
            description: 'Is the parcel in a moorland?',
            passed: true,
            reason: 'Parcel is in a moorland',
            explanations: []
          }
        ]
      }

      // What the availability calculation concluded before the rules are run
      const reportAvailability = (isAvailable) =>
        actionTransformer.mockImplementation((action) => ({
          code: action.code,
          description: action.description,
          isAvailable,
          availability: { unit: 'ha', value: 1.5 }
        }))

      const requestActions = (showActionResults) =>
        getActionsForParcel(
          mockParcel,
          mockPayload,
          showActionResults,
          prepared([mockEnabledActionsForParcel[0]]),
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

      test('should run the rules even when action results are not requested', async () => {
        reportAvailability(true)

        await requestActions(false)

        expect(runParcelRules).toHaveBeenCalledTimes(1)
      })

      test('should not run the rules for an action that is already unavailable', async () => {
        reportAvailability(false)

        await requestActions(true)

        expect(runParcelRules).not.toHaveBeenCalled()
      })

      test('should run the rules for an available action with the request context', async () => {
        const plannedActions = [
          { actionCode: 'CMOR1', quantity: 1, unit: 'ha' }
        ]
        mergeAgreementsTransformer.mockReturnValue(plannedActions)
        reportAvailability(true)

        await requestActions(true)

        expect(runParcelRules).toHaveBeenCalledTimes(1)
        expect(runParcelRules).toHaveBeenCalledWith(
          mockEnabledActionsForParcel[0],
          plannedActions,
          {
            enabledActions: [mockEnabledActionsForParcel[0]],
            compatibilityCheckFn: mockCompatibilityCheckFn,
            parcel: mockParcel,
            postgresDb: mockRequest.server.postgresDb,
            logger: mockLogger
          }
        )
      })

      test("should hand the rules an action's cap and its base actions, when given them", async () => {
        const supplementBaseActions = {
          baseCodes: ['CLIG3'],
          baseActionCode: 'CLIG3',
          baseAction: { actionCode: 'CLIG3', areaSqm: 2000 }
        }
        reportAvailability(true)

        await getActionsForParcel(
          mockParcel,
          mockPayload,
          false,
          {
            ...prepared(mockEnabledActionsForParcel),
            availableAreaCapSqm: { UPL1: 2000 },
            supplementBaseActions: { UPL1: supplementBaseActions }
          },
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

        const contextFor = (code) =>
          runParcelRules.mock.calls.find(([action]) => action.code === code)[2]
        expect(contextFor('UPL1')).toEqual(
          expect.objectContaining({ supplementBaseActions, areaCapSqm: 2000 })
        )
        expect(contextFor('HEF1').supplementBaseActions).toBeUndefined()
        expect(contextFor('HEF1').areaCapSqm).toBeUndefined()
      })

      test('should hand the rules the base actions the available area was worked out with', async () => {
        const baseCodesBySupplement = new Map([['SPM5', new Set(['AGF1'])]])
        reportAvailability(true)

        await getActionsForParcel(
          mockParcel,
          mockPayload,
          false,
          { ...prepared(mockEnabledActionsForParcel), baseCodesBySupplement },
          mockCompatibilityCheckFn,
          mockRequest,
          []
        )

        const [, , context] = runParcelRules.mock.calls[0]
        expect(context.baseCodesBySupplement).toBe(baseCodesBySupplement)
      })

      test('should mark the action unavailable, reporting the failed rules as the reason', async () => {
        reportAvailability(true)
        runParcelRules.mockResolvedValue(failedRulesResult)

        const result = await requestActions(true)

        expect(result.actions).toEqual([
          {
            code: 'UPL1',
            description: 'Action 1',
            isAvailable: false,
            hasSupplements: false,
            availability: { unit: 'ha', value: 1.5 },
            unavailableReason: {
              code: 'rule-failed',
              reason: 'Consent is needed from Natural England',
              metadata: {
                results: [
                  {
                    name: 'sssi-consent-required',
                    description: 'Is consent needed from Natural England?',
                    explanations: [
                      { title: 'SSSI', lines: ['Parcel is in an SSSI'] }
                    ]
                  }
                ]
              }
            }
          }
        ])
      })

      test('should leave the action available when the rules do not pass but no individual rule failed', async () => {
        reportAvailability(true)
        runParcelRules.mockResolvedValue({
          passed: false,
          results: [failedRulesResult.results[1]]
        })

        const result = await requestActions(true)

        expect(result.actions).toEqual([
          {
            code: 'UPL1',
            description: 'Action 1',
            isAvailable: true,
            hasSupplements: false,
            availability: { unit: 'ha', value: 1.5 }
          }
        ])
      })

      test('should leave the action available when the rules pass', async () => {
        reportAvailability(true)

        const result = await requestActions(true)

        expect(result.actions).toEqual([
          {
            code: 'UPL1',
            description: 'Action 1',
            isAvailable: true,
            hasSupplements: false,
            availability: { unit: 'ha', value: 1.5 }
          }
        ])
      })
    })
  })
})
