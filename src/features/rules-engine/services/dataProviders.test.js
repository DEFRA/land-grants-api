import { requirementProviders } from './dataProviders.js'
import { REQUIRED_RULE_DATA } from './requiredRuleData.js'
import { rules } from '~/src/features/rules-engine/rules/index.js'
import { configSchemaByRuleKey } from '~/src/features/rules-engine/rules/schemas.js'
import {
  getDataLayerQueryAccumulated,
  getDataLayerQueryUnion
} from '~/src/features/data-layers/queries/getDataLayer.query.js'
import { getMoorlandIntersectPercentage } from '~/src/features/parcel/queries/getMoorlandIntersectPercentage.js'
import { getLandData } from '~/src/features/parcel/queries/getLandData.query.js'
import { getLfaIntersectPercentage } from '~/src/features/parcel/queries/getLfaIntersectPercentage.js'
import { getSdaIntersectPercentage } from '~/src/features/parcel/queries/getSdaIntersectPercentage.js'
import { getBoundaryIntersection } from '~/src/features/data-layers/queries/getBoundaryIntersection.query.js'
import { getBoundaryIntersectionForLessFavouredArea } from '~/src/features/data-layers/queries/getBoundaryIntersectionForLessFavouredArea.query.js'
import { getAvailableArea } from '~/src/features/application/service/get-available-area.js'
import { getLandCoversForParcel } from '~/src/features/parcel/queries/getLandCoversForParcel.query.js'
import { getLandCoversForAction } from '~/src/features/land-cover-codes/queries/getLandCoversForActions.query.js'
import {
  getSupplementBaseActions,
  getAreaLeftWithinBaseActions,
  capSupplementAtBaseActions
} from '~/src/features/application/service/supplement-base-actions.js'
import {
  DATA_LAYER_TYPES,
  LESS_FAVOURED_AREAS,
  MOORLAND,
  SEVERELY_DISADVANTAGED_AREA
} from '~/src/features/data-layers/constants/data_layer.js'

vi.mock(
  '~/src/features/data-layers/queries/getDataLayer.query.js',
  async (importOriginal) => {
    const actual = await importOriginal()
    return {
      ...actual,
      getDataLayerQueryAccumulated: vi.fn(),
      getDataLayerQueryUnion: vi.fn()
    }
  }
)
vi.mock('~/src/features/parcel/queries/getMoorlandIntersectPercentage.js')
vi.mock('~/src/features/parcel/queries/getLandData.query.js')
vi.mock('~/src/features/parcel/queries/getLfaIntersectPercentage.js')
vi.mock('~/src/features/parcel/queries/getSdaIntersectPercentage.js')
vi.mock('~/src/features/data-layers/queries/getBoundaryIntersection.query.js')
vi.mock(
  '~/src/features/data-layers/queries/getBoundaryIntersectionForLessFavouredArea.query.js'
)
vi.mock('~/src/features/application/service/get-available-area.js')
vi.mock('~/src/features/parcel/queries/getLandCoversForParcel.query.js')
vi.mock('~/src/features/application/service/supplement-base-actions.js')
vi.mock(
  '~/src/features/land-cover-codes/queries/getLandCoversForActions.query.js'
)

describe('requirementProviders', () => {
  const db = {}
  const logger = { warn: vi.fn(), error: vi.fn() }
  const action = { code: 'BND1', quantity: 50 }
  const actions = [{ code: 'BND1', applicationUnitOfMeasurement: 'm' }]
  const agreements = [{ actionCode: 'BND2', quantity: 200, unit: 'm' }]
  const compatibilityCheckFn = vi.fn()
  const landAction = { sheetId: 'SH123', parcelId: '9456', actions: [action] }

  const ctx = {
    action,
    actions,
    agreements,
    compatibilityCheckFn,
    landAction,
    db,
    logger
  }

  const emptyApplication = () => ({ landParcel: {} })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('has a provider for every data type the rules can require except the applied-for quantity', () => {
    const providedTypes = Object.keys(requirementProviders)
    const expectedTypes = Object.values(REQUIRED_RULE_DATA).filter(
      (type) => type !== REQUIRED_RULE_DATA.APPLIED_FOR_QUANTITY
    )

    expect(providedTypes.sort()).toEqual(expectedTypes.sort())
  })

  // A layerName the config schema accepts but no strategy handles passes
  // validation, then fails every application at runtime
  describe.each([
    REQUIRED_RULE_DATA.INTERSECTION,
    REQUIRED_RULE_DATA.BOUNDARY_INTERSECTION
  ])('every layerName a rule schema accepts has a %s strategy', (type) => {
    const layersAcceptedByRules = [
      ...new Set(
        Object.entries(rules)
          .filter(([, rule]) => rule.requires?.some((req) => req.type === type))
          .flatMap(
            ([key]) =>
              configSchemaByRuleKey[key].describe().keys?.layerName?.allow ?? []
          )
      )
    ]

    it('finds rules that need this data', () => {
      expect(layersAcceptedByRules.length).toBeGreaterThan(0)
    })

    it.each(layersAcceptedByRules)('handles %s', async (layer) => {
      await requirementProviders[type].fetch({ layer }, ctx)

      expect(logger.warn).not.toHaveBeenCalled()
    })
  })

  describe('INTERSECTION', () => {
    const provider = requirementProviders[REQUIRED_RULE_DATA.INTERSECTION]

    it('dedupes by layer', () => {
      expect(provider.dedupeKey({ layer: 'sssi' })).toBe('intersection:sssi')
      expect(provider.dedupeKey({ layer: 'moorland' })).toBe(
        'intersection:moorland'
      )
    })

    it('reports the moorland intersection as a percentage', async () => {
      getMoorlandIntersectPercentage.mockResolvedValue(42)

      const value = await provider.fetch({ layer: 'moorland' }, ctx)

      expect(value).toEqual({ intersectingAreaPercentage: 42 })
      expect(getMoorlandIntersectPercentage).toHaveBeenCalledWith(
        'SH123',
        '9456',
        db,
        logger
      )
    })

    it('reports the less favoured area intersection as a percentage', async () => {
      getLfaIntersectPercentage.mockResolvedValue(17)

      const value = await provider.fetch({ layer: LESS_FAVOURED_AREAS }, ctx)

      expect(value).toEqual({ intersectingAreaPercentage: 17 })
      expect(getLfaIntersectPercentage).toHaveBeenCalledWith(
        'SH123',
        '9456',
        db,
        logger
      )
    })

    it('accumulates the sssi intersection across overlapping features', async () => {
      const sssi = { intersectingAreaPercentage: 10, intersectionAreaSqm: 500 }
      getDataLayerQueryAccumulated.mockResolvedValue(sssi)

      const value = await provider.fetch({ layer: 'sssi' }, ctx)

      expect(value).toBe(sssi)
      expect(getDataLayerQueryAccumulated).toHaveBeenCalledWith(
        'SH123',
        '9456',
        DATA_LAYER_TYPES.sssi,
        db,
        logger
      )
    })

    it('unions the historic features intersection', async () => {
      const historic = { intersectingAreaPercentage: 5 }
      getDataLayerQueryUnion.mockResolvedValue(historic)

      const value = await provider.fetch({ layer: 'historic_features' }, ctx)

      expect(value).toBe(historic)
      expect(getDataLayerQueryUnion).toHaveBeenCalledWith(
        'SH123',
        '9456',
        DATA_LAYER_TYPES.historic_features,
        db,
        logger
      )
    })

    it('reads the severely disadvantaged area intersection', async () => {
      const sda = { intersectingAreaPercentage: 80 }
      getSdaIntersectPercentage.mockResolvedValue(sda)

      const value = await provider.fetch(
        { layer: 'severely_disadvantaged_area' },
        ctx
      )

      expect(value).toBe(sda)
      expect(getSdaIntersectPercentage).toHaveBeenCalledWith(
        'SH123',
        '9456',
        db,
        logger
      )
    })

    it('warns and resolves null for a layer with no strategy', async () => {
      const value = await provider.fetch({ layer: 'unknown' }, ctx)

      expect(value).toBeNull()
      expect(logger.warn).toHaveBeenCalledWith(
        "No intersection strategy for data layer 'unknown'"
      )
    })

    it('resolves null for a layer with no strategy when there is no logger', async () => {
      const value = await provider.fetch(
        { layer: 'unknown' },
        { ...ctx, logger: undefined }
      )

      expect(value).toBeNull()
    })

    it('stores each layer under the parcel intersections', () => {
      const application = emptyApplication()

      provider.apply(application, { layer: 'sssi' }, { a: 1 })
      provider.apply(application, { layer: 'moorland' }, { b: 2 })

      expect(application.landParcel.intersections).toEqual({
        sssi: { a: 1 },
        moorland: { b: 2 }
      })
    })
  })

  describe('BOUNDARY_INTERSECTION', () => {
    const provider =
      requirementProviders[REQUIRED_RULE_DATA.BOUNDARY_INTERSECTION]

    it('dedupes by layer', () => {
      expect(provider.dedupeKey({ layer: 'sssi' })).toBe(
        'boundaryIntersection:sssi'
      )
    })

    it.each([
      ['sssi', DATA_LAYER_TYPES.sssi],
      ['historic_features', DATA_LAYER_TYPES.historic_features]
    ])('reads the %s boundary intersection', async (layer, dataLayerType) => {
      const intersection = { intersects: true }
      getBoundaryIntersection.mockResolvedValue(intersection)

      const value = await provider.fetch({ layer }, ctx)

      expect(value).toBe(intersection)
      expect(getBoundaryIntersection).toHaveBeenCalledWith(
        'SH123',
        '9456',
        dataLayerType,
        db,
        logger
      )
    })

    it.each([MOORLAND, SEVERELY_DISADVANTAGED_AREA])(
      'reads the %s less favoured area boundary intersection',
      async (layer) => {
        const intersection = { intersects: true }
        getBoundaryIntersectionForLessFavouredArea.mockResolvedValue(
          intersection
        )

        const value = await provider.fetch({ layer }, ctx)

        expect(value).toBe(intersection)
        expect(getBoundaryIntersectionForLessFavouredArea).toHaveBeenCalledWith(
          'SH123',
          '9456',
          layer,
          db,
          logger
        )
        expect(getBoundaryIntersection).not.toHaveBeenCalled()
      }
    )

    it('warns and resolves null for a layer with no strategy', async () => {
      const value = await provider.fetch({ layer: 'unknown_layer' }, ctx)

      expect(value).toBeNull()
      expect(getBoundaryIntersection).not.toHaveBeenCalled()
      expect(getBoundaryIntersectionForLessFavouredArea).not.toHaveBeenCalled()
      expect(logger.warn).toHaveBeenCalledWith(
        "No boundary intersection strategy for data layer 'unknown_layer'"
      )
    })

    it('stores each layer under the parcel boundary intersections', () => {
      const application = emptyApplication()

      provider.apply(application, { layer: 'sssi' }, { a: 1 })
      provider.apply(application, { layer: 'historic_features' }, { b: 2 })
      provider.apply(
        application,
        { layer: 'severely_disadvantaged_area' },
        { c: 3 }
      )

      expect(application.landParcel.boundaryIntersections).toEqual({
        sssi: { a: 1 },
        historic_features: { b: 2 },
        severely_disadvantaged_area: { c: 3 }
      })
    })
  })

  describe('PARCEL_SIZE', () => {
    const provider = requirementProviders[REQUIRED_RULE_DATA.PARCEL_SIZE]

    it('dedupes to a single fetch', () => {
      expect(provider.dedupeKey({})).toBe('parcelSize')
    })

    it('reads the land data of the parcel', async () => {
      const landData = [{ area: 12000 }]
      getLandData.mockResolvedValue(landData)

      const value = await provider.fetch({}, ctx)

      expect(value).toBe(landData)
      expect(getLandData).toHaveBeenCalledWith('SH123', '9456', db, logger)
    })

    it('stores the area of the first row as the parcel size', () => {
      const application = emptyApplication()

      provider.apply(application, {}, [{ area: 12000 }, { area: 1 }])

      expect(application.landParcel.parcelSizeSqm).toBe(12000)
    })

    it.each([
      ['no land data', null],
      ['an empty result', []],
      ['a row without an area', [{}]]
    ])('stores a parcel size of zero for %s', (_, landData) => {
      const application = emptyApplication()

      provider.apply(application, {}, landData)

      expect(application.landParcel.parcelSizeSqm).toBe(0)
    })
  })

  describe('AVAILABLE_AREA', () => {
    const provider = requirementProviders[REQUIRED_RULE_DATA.AVAILABLE_AREA]

    it('dedupes to a single fetch', () => {
      expect(provider.dedupeKey({})).toBe('availableArea')
    })

    it('works out the available area from the whole context', async () => {
      const availableArea = { availableAreaSqm: 5000 }
      getAvailableArea.mockResolvedValue(availableArea)

      const value = await provider.fetch({}, ctx)

      expect(value).toBe(availableArea)
      expect(getAvailableArea).toHaveBeenCalledWith(action, {
        actions,
        agreements,
        compatibilityCheckFn,
        landAction,
        db,
        logger,
        baseCodesBySupplement: undefined
      })
    })

    it('passes the base actions of each supplement to the calculation', async () => {
      const baseCodesBySupplement = new Map([
        ['GRH7_26', new Set(['CLIG3_26'])]
      ])
      getAvailableArea.mockResolvedValue({ availableAreaSqm: 5000 })

      await provider.fetch({}, { ...ctx, baseCodesBySupplement })

      expect(getAvailableArea).toHaveBeenCalledWith(action, {
        actions,
        agreements,
        compatibilityCheckFn,
        landAction,
        db,
        logger,
        baseCodesBySupplement
      })
    })

    it('holds a supplement to the base action /parcels/supplements worked out', async () => {
      const availableArea = { availableAreaSqm: 5000 }
      const supplementBaseActions = {
        baseCodes: ['CLIG3_26'],
        baseActionCode: 'CLIG3_26',
        baseAction: { actionCode: 'CLIG3_26', areaSqm: 4000 }
      }
      const held = { availableAreaSqm: 4000 }
      getAvailableArea.mockResolvedValue(availableArea)
      capSupplementAtBaseActions.mockReturnValue(held)

      const value = await provider.fetch(
        {},
        { ...ctx, supplementBaseActions, areaCapSqm: 4000 }
      )

      expect(value).toBe(held)
      expect(capSupplementAtBaseActions).toHaveBeenCalledWith(
        availableArea,
        action.code,
        supplementBaseActions,
        4000
      )
      expect(getSupplementBaseActions).not.toHaveBeenCalled()
      expect(getAreaLeftWithinBaseActions).not.toHaveBeenCalled()
    })

    it('holds a supplement to its base actions when validating', async () => {
      const availableArea = { availableAreaSqm: 5000 }
      const supplementBaseActions = {
        baseCodes: ['CLIG3_26'],
        baseActionCode: 'CLIG3_26',
        baseAction: null
      }
      const held = { availableAreaSqm: 0 }
      const baseCodesBySupplement = new Map([
        [action.code, new Set(['CLIG3_26'])]
      ])
      getAvailableArea.mockResolvedValue(availableArea)
      getSupplementBaseActions.mockReturnValue(supplementBaseActions)
      getAreaLeftWithinBaseActions.mockReturnValue(0)
      capSupplementAtBaseActions.mockReturnValue(held)

      const value = await provider.fetch({}, { ...ctx, baseCodesBySupplement })

      expect(value).toBe(held)
      expect(getSupplementBaseActions).toHaveBeenCalledWith(
        action,
        landAction,
        actions,
        baseCodesBySupplement
      )
      expect(getAreaLeftWithinBaseActions).toHaveBeenCalledWith(
        action,
        landAction,
        actions,
        baseCodesBySupplement,
        compatibilityCheckFn
      )
      expect(capSupplementAtBaseActions).toHaveBeenCalledWith(
        availableArea,
        action.code,
        supplementBaseActions,
        0
      )
    })

    it('leaves an action that is not a supplement as the parcel leaves it', async () => {
      const availableArea = { availableAreaSqm: 5000 }
      getAvailableArea.mockResolvedValue(availableArea)

      const value = await provider.fetch(
        {},
        { ...ctx, baseCodesBySupplement: new Map() }
      )

      expect(value).toBe(availableArea)
      expect(capSupplementAtBaseActions).not.toHaveBeenCalled()
    })

    it('stores the available area on the parcel', () => {
      const application = emptyApplication()
      const availableArea = { availableAreaSqm: 5000 }

      provider.apply(application, {}, availableArea)

      expect(application.landParcel.availableArea).toBe(availableArea)
    })
  })

  describe('AVAILABLE_LENGTH', () => {
    const provider = requirementProviders[REQUIRED_RULE_DATA.AVAILABLE_LENGTH]

    it('dedupes to a single fetch', () => {
      expect(provider.dedupeKey({})).toBe('availableLength')
    })

    it('supplies the available length the caller worked out', async () => {
      const availableLength = { availableLength: 12 }

      const value = await provider.fetch({}, { ...ctx, availableLength })

      expect(value).toBe(availableLength)
    })

    it('stores the available length as the parcel availability', () => {
      const application = emptyApplication()

      provider.apply(
        application,
        {},
        {
          availableLength: 800,
          boundaryLengthMeters: 927,
          incompatibleLengthMeters: 127
        }
      )

      expect(application.landParcel.availability).toBe(800)
    })

    it('stores the boundary and the length committed to incompatible actions', () => {
      const application = emptyApplication()

      provider.apply(
        application,
        {},
        {
          availableLength: 800,
          boundaryLengthMeters: 927,
          incompatibleLengthMeters: 127
        }
      )

      expect(application.landParcel.boundaryLength).toEqual({
        totalMeters: 927,
        incompatibleMeters: 127
      })
    })
  })

  describe('LAND_COVERS', () => {
    const provider = requirementProviders[REQUIRED_RULE_DATA.LAND_COVERS]

    it('dedupes to a single fetch', () => {
      expect(provider.dedupeKey({})).toBe('landCovers')
    })

    it('reads the land covers of the parcel', async () => {
      const landCovers = [{ landCoverClassCode: '110', areaSqm: 100 }]
      getLandCoversForParcel.mockResolvedValue(landCovers)

      const value = await provider.fetch({}, ctx)

      expect(value).toBe(landCovers)
      expect(getLandCoversForParcel).toHaveBeenCalledWith(
        'SH123',
        '9456',
        db,
        logger
      )
    })

    it('stores the land covers on the parcel', () => {
      const application = emptyApplication()
      const landCovers = [{ landCoverClassCode: '110' }]

      provider.apply(application, {}, landCovers)

      expect(application.landParcel.landCovers).toBe(landCovers)
    })
  })

  describe('ACTION_LAND_COVERS', () => {
    const provider = requirementProviders[REQUIRED_RULE_DATA.ACTION_LAND_COVERS]

    it('dedupes to a single fetch', () => {
      expect(provider.dedupeKey({})).toBe('actionLandCovers')
    })

    it('reads the land covers valid for the action applied for', async () => {
      const actionLandCovers = { BND1: [{ landCoverClassCode: '110' }] }
      getLandCoversForAction.mockResolvedValue(actionLandCovers)

      const value = await provider.fetch({}, ctx)

      expect(value).toBe(actionLandCovers)
      expect(getLandCoversForAction).toHaveBeenCalledWith('BND1', db, logger)
    })

    it('stores the action land covers on the application, not the parcel', () => {
      const application = emptyApplication()
      const actionLandCovers = { BND1: [] }

      provider.apply(application, {}, actionLandCovers)

      expect(application.actionLandCovers).toBe(actionLandCovers)
      expect(application.landParcel).toEqual({})
    })
  })

  describe('SUPPLEMENT_BASE_ACTION', () => {
    const provider =
      requirementProviders[REQUIRED_RULE_DATA.SUPPLEMENT_BASE_ACTION]
    const supplementBaseActions = {
      baseCodes: ['CLIG3_26'],
      baseActionCode: 'CLIG3_26',
      baseAction: null
    }

    it('dedupes to a single fetch', () => {
      expect(provider.dedupeKey({})).toBe('supplementBaseActions')
    })

    it("works out the supplement's base actions on the parcel", async () => {
      const baseCodesBySupplement = new Map([
        ['GRH7_26', new Set(['CLIG3_26'])]
      ])
      getSupplementBaseActions.mockReturnValue(supplementBaseActions)

      const value = await provider.fetch({}, { ...ctx, baseCodesBySupplement })

      expect(value).toBe(supplementBaseActions)
      expect(getSupplementBaseActions).toHaveBeenCalledWith(
        action,
        landAction,
        actions,
        baseCodesBySupplement
      )
    })

    it('uses the base actions /parcels/supplements worked out, when it gives them', async () => {
      const value = await provider.fetch({}, { ...ctx, supplementBaseActions })

      expect(value).toBe(supplementBaseActions)
      expect(getSupplementBaseActions).not.toHaveBeenCalled()
    })

    it('finds no base actions without the compatibility matrix', async () => {
      await provider.fetch({}, ctx)

      expect(getSupplementBaseActions).toHaveBeenCalledWith(
        action,
        landAction,
        actions,
        new Map()
      )
    })

    it('stores them on the application', () => {
      const application = emptyApplication()

      provider.apply(application, {}, supplementBaseActions)

      expect(application.supplementBaseActions).toBe(supplementBaseActions)
    })
  })
})
