import {
  isAreaUnit,
  isLengthUnit
} from '~/src/features/common/constants/unit_type.js'
import { actionTransformer } from '~/src/features/parcel/transformers/2.0.0/parcelActions.transformer.js'
import { findMaximumAvailableArea } from '~/src/features/available-area/availableArea.js'
import { calculateAvailableLength } from '~/src/features/available-length/availableLength.js'
import { formatExplanationSections } from '~/src/features/available-area/explanations.js'
import { formatLengthExplanationSections } from '~/src/features/available-length/explanations.js'
import { sidednessOf } from '~/src/features/common/constants/sidedness.js'
import { getAvailableAreaDataRequirements } from '~/src/features/available-area/availableAreaDataRequirements.js'
import { sqmToHaRounded } from '~/src/features/common/helpers/measurement.js'
import {
  areaUnavailableReason,
  lengthUnavailableReason
} from './unavailability.js'

/**
 * @import {LandParcelDb} from '~/src/features/parcel/parcel.d.js'
 * @import {Logger} from '~/src/features/common/logger.d.js'
 * @import {Pool} from '~/src/features/common/postgres.d.js'
 * @import {Action} from '~/src/features/actions/action.d.js'
 * @import {ActionWithArea, AvailableAreaDataRequirements, AvailableAreaForActionLp, CompatibilityCheckFn} from '~/src/features/available-area/available-area.d.js'
 * @import {ActionWithLength, AvailableLength, SidednessByActionCode} from '~/src/features/available-length/available-length.d.js'
 * @import {AreaCapExplanation} from '~/src/features/parcel/parcel.d.js'
 */

/**
 * An action's response entry, and the available length it was worked out from
 * when it is linear, for the action's rules to check without recalculating.
 * @typedef {object} ActionWithAvailability
 * @property {object} actionWithAvailability - The transformed action
 * @property {AvailableLength} [availableLength] - The boundary still claimable
 */

/**
 * Caps an area result at a limit from outside the calculation, such as the
 * area a supplement's base actions leave it. The result is otherwise as the
 * calculation gave it, so the action is reported as any other.
 * @param {AvailableAreaForActionLp} lpResult - The available area calculation's result
 * @param {number} [areaCapSqm] - The most the action can have, in square metres
 * @returns {AvailableAreaForActionLp} The result, capped
 */
const capAvailableArea = (lpResult, areaCapSqm) =>
  areaCapSqm === undefined || lpResult.availableAreaSqm <= areaCapSqm
    ? lpResult
    : {
        ...lpResult,
        availableAreaSqm: areaCapSqm,
        availableAreaHectares: sqmToHaRounded(areaCapSqm)
      }

/**
 * Compute a single action's entry for the parcel actions response, running it
 * through the AAC when its unit competes for area. Always returns the action,
 * even at zero available area - see the feature readme.
 * @param {Action} action - The action to compute
 * @param {ActionWithArea[]} areaActions - The existing/planned actions competing for area
 * @param {AvailableAreaDataRequirements} availableAreaDataRequirements - The land cover and eligibility data
 * @param {object} context
 * @param {boolean} context.showActionResults - Whether to show action results
 * @param {CompatibilityCheckFn} context.compatibilityCheckFn - The compatibility check function
 * @param {number} [context.areaCapSqm] - The most the action can have, in square metres, whatever the parcel leaves it
 * @param {AreaCapExplanation} [context.areaCapExplanation] - The explanation section for the cap
 * @returns {ActionWithAvailability} The transformed action
 */
function buildActionWithAvailableArea(
  action,
  areaActions,
  availableAreaDataRequirements,
  context
) {
  const {
    showActionResults,
    compatibilityCheckFn,
    areaCapSqm,
    areaCapExplanation
  } = context

  const parcelResult = findMaximumAvailableArea(
    action.code,
    areaActions,
    compatibilityCheckFn,
    availableAreaDataRequirements
  )
  const lpResult = capAvailableArea(parcelResult, areaCapSqm)

  const areaCalculation = {
    ...lpResult,
    unavailableReason: lpResult.feasible
      ? undefined
      : areaUnavailableReason(lpResult),
    // The land parcel's sections end with what it leaves the action, before
    // the cap; the cap's section then gives the area reported
    explanations: [
      ...formatExplanationSections(lpResult.context, {
        targetAction: action.code,
        availableAreaSqm: parcelResult.availableAreaSqm,
        totalValidLandCoverSqm: lpResult.totalValidLandCoverSqm,
        landCoverToString: availableAreaDataRequirements.landCoverToString,
        feasible: lpResult.feasible
      }),
      ...(areaCapExplanation
        ? [areaCapExplanation(parcelResult.availableAreaSqm)]
        : [])
    ]
  }

  return {
    actionWithAvailability: actionTransformer(
      action,
      areaCalculation,
      showActionResults
    )
  }
}

/**
 * Compute a linear action's entry, deducting the boundary already committed to
 * incompatible actions. Actions that exceed the boundary make it unavailable
 * before its rules run: when the records cannot be right, that is what needs
 * resolving first. Its minimum length is the minimum-length rule's to check.
 * @param {Action} action - The action to compute
 * @param {ActionWithLength[]} lengthActions - The existing/planned actions competing for the boundary
 * @param {number} boundaryLengthMeters - The parcel's perimeter
 * @param {object} context
 * @param {boolean} context.showActionResults - Whether to show action results
 * @param {CompatibilityCheckFn} context.compatibilityCheckFn - The compatibility check function
 * @param {SidednessByActionCode} context.sidednessByActionCode - The sidedness of the codes on the boundary
 * @returns {ActionWithAvailability} The transformed action and its available length
 */
function buildActionWithAvailableLength(
  action,
  lengthActions,
  boundaryLengthMeters,
  context
) {
  const { showActionResults, compatibilityCheckFn, sidednessByActionCode } =
    context

  const availableLength = calculateAvailableLength(action.code, lengthActions, {
    compatibilityCheckFn,
    boundaryLengthMeters,
    sidednessByActionCode
  })

  const targetSidedness = sidednessOf(action.code, sidednessByActionCode)
  const explanations = formatLengthExplanationSections(availableLength, {
    targetAction: action.code,
    targetSidedness
  })

  const lengthCalculation = {
    ...availableLength,
    unavailableReason: availableLength.feasible
      ? undefined
      : lengthUnavailableReason(availableLength.incompatibleActions),
    explanations
  }

  return {
    actionWithAvailability: actionTransformer(
      action,
      lengthCalculation,
      showActionResults
    ),
    availableLength
  }
}

/**
 * Compute one action's entry, fetching the data its unit's calculation needs.
 * The builders themselves are pure; the I/O belongs here.
 * @param {Action} action - The action to compute
 * @param {{area: ActionWithArea[], length: ActionWithLength[]}} competingActions - What competes on this parcel
 * @param {object} context
 * @param {boolean} context.showActionResults - Whether to show action results
 * @param {CompatibilityCheckFn} context.compatibilityCheckFn - The compatibility check function
 * @param {number|null} context.boundaryLengthMeters - The parcel's perimeter
 * @param {SidednessByActionCode} context.sidednessByActionCode - The sidedness of the codes on the boundary
 * @param {LandParcelDb} context.parcel - The parcel
 * @param {Pool} context.postgresDb - The postgres database
 * @param {Logger} context.logger - The logger
 * @param {Map<string, Promise<unknown>>} [context.parcelDataCache] - Parcel data shared across the request's actions
 * @param {number} [context.areaCapSqm] - The most an area action can have, in square metres, whatever the parcel leaves it
 * @param {AreaCapExplanation} [context.areaCapExplanation] - The explanation section for the cap
 * @param {Map<string, Set<string>>} [context.baseCodesBySupplement] - The base actions of each supplement, to keep each supplement within its base actions' land
 * @param {Set<string>} [context.actionCodesOnParcel] - Every existing and planned action on the parcel, whatever its unit
 * @returns {Promise<ActionWithAvailability>} The transformed action, and its available length when linear
 */
export async function buildActionWithAvailability(
  action,
  competingActions,
  context
) {
  const {
    showActionResults,
    compatibilityCheckFn,
    boundaryLengthMeters,
    sidednessByActionCode,
    parcel,
    postgresDb,
    logger,
    parcelDataCache,
    areaCapSqm,
    areaCapExplanation,
    baseCodesBySupplement,
    actionCodesOnParcel
  } = context
  const unit = action.applicationUnitOfMeasurement

  if (isAreaUnit(unit)) {
    const availableAreaDataRequirements =
      await getAvailableAreaDataRequirements(
        action.code,
        parcel.sheet_id,
        parcel.parcel_id,
        competingActions.area,
        postgresDb,
        logger,
        parcelDataCache
      )

    return buildActionWithAvailableArea(
      action,
      competingActions.area,
      {
        ...availableAreaDataRequirements,
        baseCodesBySupplement,
        actionCodesOnParcel
      },
      {
        showActionResults,
        compatibilityCheckFn,
        areaCapSqm,
        areaCapExplanation
      }
    )
  }

  if (isLengthUnit(unit) && boundaryLengthMeters !== null) {
    return buildActionWithAvailableLength(
      action,
      competingActions.length,
      boundaryLengthMeters,
      { showActionResults, compatibilityCheckFn, sidednessByActionCode }
    )
  }

  // No ceiling to report: a count action, or a perimeter that could not be read
  return {
    actionWithAvailability: actionTransformer(
      action,
      undefined,
      showActionResults
    )
  }
}
