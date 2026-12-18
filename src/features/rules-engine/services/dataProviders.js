import {
  getDataLayerQueryAccumulated,
  getDataLayerQueryUnion
} from '~/src/features/data-layers/queries/getDataLayer.query.js'
import { getMoorlandIntersectPercentage } from '~/src/features/parcel/queries/getMoorlandIntersectPercentage.js'
import { getLandData } from '~/src/features/parcel/queries/getLandData.query.js'
import { getLfaIntersectPercentage } from '../../parcel/queries/getLfaIntersectPercentage.js'
import { getSdaIntersectPercentage } from '../../parcel/queries/getSdaIntersectPercentage.js'
import { getBoundaryIntersection } from '../../data-layers/queries/getBoundaryIntersection.query.js'
import { REQUIRED_RULE_DATA } from './requiredRuleData.js'
import { getAvailableArea } from '../../application/service/get-available-area.js'
import { getLandCoversForParcel } from '../../parcel/queries/getLandCoversForParcel.query.js'
import {
  getSupplementBaseActions,
  getAreaLeftWithinBaseActions,
  capSupplementAtBaseActions
} from '../../application/service/supplement-base-actions.js'
import { getLandCoversForAction } from '../../land-cover-codes/queries/getLandCoversForActions.query.js'
import {
  DATA_LAYER_TYPES,
  HISTORIC_FEATURES,
  LESS_FAVOURED_AREAS,
  MOORLAND,
  SEVERELY_DISADVANTAGED_AREA,
  SSSI
} from '~/src/features/data-layers/constants/data_layer.js'
import { getBoundaryIntersectionForLessFavouredArea } from '../../data-layers/queries/getBoundaryIntersectionForLessFavouredArea.query.js'

const moorlandIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) => ({
  intersectingAreaPercentage: await getMoorlandIntersectPercentage(
    sheetId,
    parcelId,
    db,
    logger
  )
})

const lessFavouredAreaIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) => ({
  intersectingAreaPercentage: await getLfaIntersectPercentage(
    sheetId,
    parcelId,
    db,
    logger
  )
})

const sssiIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) =>
  getDataLayerQueryAccumulated(
    sheetId,
    parcelId,
    DATA_LAYER_TYPES[SSSI],
    db,
    logger
  )

const historicFeaturesIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) =>
  getDataLayerQueryUnion(
    sheetId,
    parcelId,
    DATA_LAYER_TYPES[HISTORIC_FEATURES],
    db,
    logger
  )

// we dont have any actions configured for severely_disadvantaged_area
const severelyDisadvantagedAreaIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) => getSdaIntersectPercentage(sheetId, parcelId, db, logger)

const intersectionLayerStrategies = {
  [MOORLAND]: moorlandIntersection,
  [LESS_FAVOURED_AREAS]: lessFavouredAreaIntersection,
  [SSSI]: sssiIntersection,
  [HISTORIC_FEATURES]: historicFeaturesIntersection,
  [SEVERELY_DISADVANTAGED_AREA]: severelyDisadvantagedAreaIntersection
}

const sssiBoundaryIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) =>
  getBoundaryIntersection(sheetId, parcelId, DATA_LAYER_TYPES[SSSI], db, logger)

const historicFeaturesBoundaryIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) =>
  getBoundaryIntersection(
    sheetId,
    parcelId,
    DATA_LAYER_TYPES[HISTORIC_FEATURES],
    db,
    logger
  )

const moorlandBoundaryIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) =>
  getBoundaryIntersectionForLessFavouredArea(
    sheetId,
    parcelId,
    MOORLAND,
    db,
    logger
  )

const severelyDisadvantagedAreaBoundaryIntersection = async ({
  landAction: { sheetId, parcelId },
  db,
  logger
}) =>
  getBoundaryIntersectionForLessFavouredArea(
    sheetId,
    parcelId,
    SEVERELY_DISADVANTAGED_AREA,
    db,
    logger
  )

const boundaryIntersection = {
  [SSSI]: sssiBoundaryIntersection,
  [HISTORIC_FEATURES]: historicFeaturesBoundaryIntersection,
  [MOORLAND]: moorlandBoundaryIntersection,
  [SEVERELY_DISADVANTAGED_AREA]: severelyDisadvantagedAreaBoundaryIntersection
}

export const requirementProviders = {
  [REQUIRED_RULE_DATA.INTERSECTION]: {
    dedupeKey: (req) => `intersection:${req.layer}`,
    fetch: (req, ctx) => {
      const strategy = intersectionLayerStrategies[req.layer]
      if (!strategy) {
        ctx.logger?.warn?.(
          `No intersection strategy for data layer '${req.layer}'`
        )
        return null
      }
      return strategy(ctx)
    },
    apply: (application, req, value) => {
      application.landParcel.intersections ??= {}
      application.landParcel.intersections[req.layer] = value
    }
  },
  [REQUIRED_RULE_DATA.BOUNDARY_INTERSECTION]: {
    dedupeKey: (req) => `boundaryIntersection:${req.layer}`,
    fetch: (req, ctx) => {
      const strategy = boundaryIntersection[req.layer]
      if (!strategy) {
        ctx.logger?.warn?.(
          `No boundary intersection strategy for data layer '${req.layer}'`
        )
        return null
      }
      return strategy(ctx)
    },
    apply: (application, req, value) => {
      application.landParcel.boundaryIntersections ??= {}
      application.landParcel.boundaryIntersections[req.layer] = value
    }
  },
  [REQUIRED_RULE_DATA.PARCEL_SIZE]: {
    dedupeKey: () => 'parcelSize',
    fetch: (_req, { landAction: { sheetId, parcelId }, db, logger }) =>
      getLandData(sheetId, parcelId, db, logger),
    apply: (application, _req, landParcel) => {
      application.landParcel.parcelSizeSqm = landParcel?.[0]?.area ?? 0
    }
  },
  [REQUIRED_RULE_DATA.AVAILABLE_AREA]: {
    dedupeKey: () => 'availableArea',
    fetch: async (
      _req,
      {
        action,
        actions,
        agreements,
        compatibilityCheckFn,
        landAction,
        baseCodesBySupplement,
        supplementBaseActions,
        areaCapSqm,
        db,
        logger
      }
    ) => {
      const availableArea = await getAvailableArea(
        action,
        actions,
        agreements,
        compatibilityCheckFn,
        landAction,
        db,
        logger,
        baseCodesBySupplement
      )

      // /parcels/supplements has already worked out the supplement's base
      // action and what it leaves the supplement, so hold it to that
      if (supplementBaseActions && areaCapSqm !== undefined) {
        return capSupplementAtBaseActions(
          availableArea,
          action.code,
          supplementBaseActions,
          areaCapSqm
        )
      }

      // Validation works them out from the actions applied for: /parcels
      // lists actions before anything is, so gives neither
      return baseCodesBySupplement?.has(action.code)
        ? capSupplementAtBaseActions(
            availableArea,
            action.code,
            getSupplementBaseActions(
              action,
              landAction,
              actions,
              baseCodesBySupplement
            ),
            getAreaLeftWithinBaseActions(
              action,
              landAction,
              actions,
              baseCodesBySupplement,
              compatibilityCheckFn
            )
          )
        : availableArea
    },
    apply: (application, _req, value) => {
      application.landParcel.availableArea = value
      application.landParcel.availableAreaSqm = value.availableAreaSqm
    }
  },
  [REQUIRED_RULE_DATA.AVAILABLE_LENGTH]: {
    dedupeKey: () => 'availableLength',
    // Worked out before the rules run, by both /parcels and validation, so the rules check the figure the caller acts on
    fetch: (_req, { availableLength }) => availableLength,
    apply: (application, _req, value) => {
      application.landParcel.availability = value.availableLength
      application.landParcel.boundaryLength = {
        totalMeters: value.boundaryLengthMeters,
        incompatibleMeters: value.incompatibleLengthMeters
      }
    }
  },
  [REQUIRED_RULE_DATA.LAND_COVERS]: {
    dedupeKey: () => 'landCovers',
    fetch: async (_req, { landAction: { sheetId, parcelId }, db, logger }) =>
      getLandCoversForParcel(sheetId, parcelId, db, logger),
    apply: (application, _req, value) => {
      application.landParcel.landCovers = value
    }
  },
  [REQUIRED_RULE_DATA.ACTION_LAND_COVERS]: {
    dedupeKey: () => 'actionLandCovers',
    fetch: async (_req, { action, db, logger }) =>
      getLandCoversForAction(action.code, db, logger),
    apply: (application, _req, value) => {
      application.actionLandCovers = value
    }
  },
  [REQUIRED_RULE_DATA.SUPPLEMENT_BASE_ACTION]: {
    dedupeKey: () => 'supplementBaseActions',
    // /parcels/supplements gives them, worked out before the rules run;
    // validation works them out from the actions applied for
    fetch: (
      _req,
      {
        action,
        actions,
        landAction,
        baseCodesBySupplement = new Map(),
        supplementBaseActions
      }
    ) =>
      supplementBaseActions ??
      getSupplementBaseActions(
        action,
        landAction,
        actions,
        baseCodesBySupplement
      ),
    apply: (application, _req, value) => {
      application.supplementBaseActions = value
    }
  }
}
