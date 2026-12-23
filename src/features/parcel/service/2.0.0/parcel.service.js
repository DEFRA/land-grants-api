import { mergeAgreementsTransformer } from '~/src/features/agreements/transformers/agreements.transformer.js'
import { HECTARES } from '~/src/features/common/constants/unit_type.js'
import { actionsByCompetingUnit } from '~/src/features/common/helpers/action-unit.js'
import { logValidationWarn } from '~/src/features/common/helpers/logging/log-helpers.js'
import { sqmToHaRounded } from '~/src/features/common/helpers/measurement.js'
import { getBoundaryLengthMeters } from '~/src/features/parcel/boundary-length.js'
import { getSidednessForActions } from '~/src/features/parcel/boundary-sidedness.js'
import { EXISTING_ACTIONS_DO_NOT_FIT } from '~/src/features/parcel/constants/unavailable-reasons.js'
import { buildActionWithAvailability } from './action-availability.js'
import {
  areaActionsTransformer,
  lengthActionsTransformer,
  sizeTransformer
} from '../../transformers/parcelActions.transformer.js'
import { runParcelRules } from './parcel-rules.service.js'
import { ruleFailedReason } from './unavailability.js'

/**
 * Get parcel actions with their availability
 * @param {LandParcelDb} parcel - The parcel
 * @param {AgreementAction[]} actions - The actions to get
 * @param {boolean} showActionResults - Whether to show action results
 * @param {PreparedActions} preparedActions - The request's prepared enabled actions
 * @param {Function} compatibilityCheckFn - The compatibility check function
 * @param {Pool} postgresDb - The postgres database
 * @param {Logger} logger - The logger
 * @returns {Promise<any[]>} The parcel actions with their availability
 */
async function getActionsWithAvailability(
  parcel,
  actions,
  showActionResults,
  preparedActions,
  compatibilityCheckFn,
  postgresDb,
  logger
) {
  const { displayedActions, unitByActionCode } = preparedActions

  const boundaryLengthMeters = await getBoundaryLengthMeters(
    parcel,
    displayedActions,
    postgresDb,
    logger
  )

  const { area, length } = actionsByCompetingUnit(actions, unitByActionCode)

  const competingActions = {
    area: areaActionsTransformer(area),
    length: lengthActionsTransformer(length)
  }

  const sidednessByActionCode = await getSidednessForActions(
    boundaryLengthMeters,
    displayedActions,
    competingActions.length,
    postgresDb,
    logger
  )

  // The parcel's land covers and intersections are the same for every action
  const parcelDataCache = new Map()

  // Each action's availability is worked out independently, so run them together
  const actionsWithAvailability = await Promise.all(
    displayedActions.map((displayedAction) =>
      getActionWithAvailability(displayedAction, {
        actions,
        competingActions,
        preparedActions,
        showActionResults,
        compatibilityCheckFn,
        boundaryLengthMeters,
        sidednessByActionCode,
        parcel,
        postgresDb,
        logger,
        parcelDataCache
      })
    )
  )

  logActionsThatDoNotFit(actionsWithAvailability, parcel, logger)

  return actionsWithAvailability
}

/**
 * One action's availability on the parcel, marked unavailable when the rules
 * that can run before anything is applied for fail.
 * @param {Action} displayedAction - The action
 * @param {object} context
 * @param {AgreementAction[]} context.actions - The existing and planned actions on the parcel
 * @param {{ area: object[], length: object[] }} context.competingActions - Those actions, by the unit they compete for
 * @param {PreparedActions} context.preparedActions - The request's prepared enabled actions
 * @param {boolean} context.showActionResults - Whether to show action results
 * @param {Function} context.compatibilityCheckFn - The compatibility check function
 * @param {number | null} context.boundaryLengthMeters - The parcel's boundary length, when it could be read
 * @param {object} context.sidednessByActionCode - The sidedness of each linear action
 * @param {LandParcelDb} context.parcel - The parcel
 * @param {Pool} context.postgresDb - The postgres database
 * @param {Logger} context.logger - The logger
 * @param {Map<string, any>} context.parcelDataCache - The parcel's data, shared by every action
 * @returns {Promise<any>} The action with its availability
 */
async function getActionWithAvailability(displayedAction, context) {
  const {
    actions,
    competingActions,
    preparedActions,
    showActionResults,
    compatibilityCheckFn,
    boundaryLengthMeters,
    sidednessByActionCode,
    parcel,
    postgresDb,
    logger,
    parcelDataCache
  } = context
  const {
    displayedActions,
    actionCodesWithSupplements = new Set(),
    availableAreaCapSqm = {},
    areaCapExplanations = {},
    supplementBaseActions = {},
    baseCodesBySupplement
  } = preparedActions
  const { code } = displayedAction

  const { actionWithAvailability, availableLength } =
    await buildActionWithAvailability(displayedAction, competingActions, {
      showActionResults,
      compatibilityCheckFn,
      boundaryLengthMeters,
      sidednessByActionCode,
      parcel,
      postgresDb,
      logger,
      parcelDataCache,
      areaCapSqm: availableAreaCapSqm[code],
      areaCapExplanation: areaCapExplanations[code],
      baseCodesBySupplement,
      actionCodesOnParcel: new Set(actions.map((a) => a.actionCode))
    })

  actionWithAvailability.hasSupplements = actionCodesWithSupplements.has(code)

  if (actionWithAvailability.isAvailable) {
    await runRules(
      {
        displayedAction,
        actions,
        displayedActions,
        compatibilityCheckFn,
        parcel,
        actionWithAvailability,
        availableLength,
        supplementBaseActions: supplementBaseActions[code],
        areaCapSqm: availableAreaCapSqm[code],
        baseCodesBySupplement
      },
      postgresDb,
      logger
    )
  }

  return actionWithAvailability
}

function logActionsThatDoNotFit(actionsWithAvailability, parcel, logger) {
  const actionsThatDoNotFit = actionsWithAvailability.filter(
    (actionWithAvailability) =>
      actionWithAvailability.unavailableReason?.code ===
      EXISTING_ACTIONS_DO_NOT_FIT
  )

  if (actionsThatDoNotFit.length > 0) {
    logValidationWarn(logger, {
      operation: 'Action availability',
      errors: 'Existing actions do not fit the parcel',
      context: {
        sheetId: parcel.sheet_id,
        parcelId: parcel.parcel_id,
        actionCodes: actionsThatDoNotFit.map((a) => a.code).join(',')
      }
    })
  }
}

async function runRules(
  {
    displayedAction,
    actions,
    displayedActions,
    compatibilityCheckFn,
    parcel,
    actionWithAvailability,
    availableLength,
    supplementBaseActions,
    areaCapSqm,
    baseCodesBySupplement
  },
  postgresDb,
  logger
) {
  const rulesResult = await runParcelRules(displayedAction, actions, {
    enabledActions: displayedActions,
    compatibilityCheckFn,
    parcel,
    postgresDb,
    logger,
    availableLength,
    supplementBaseActions,
    areaCapSqm,
    baseCodesBySupplement
  })
  if (!rulesResult.passed) {
    const unavailableReason = ruleFailedReason(rulesResult)
    if (unavailableReason) {
      actionWithAvailability.isAvailable = false
      actionWithAvailability.unavailableReason = ruleFailedReason(rulesResult)
    }
  }
}

export async function getActionsForParcel(
  parcel,
  payload,
  showActionResults,
  preparedActions,
  compatibilityCheckFn,
  request,
  agreements
) {
  const { fields, plannedActions } = payload

  const parcelResponse = {
    parcelId: parcel.parcel_id,
    sheetId: parcel.sheet_id
  }

  if (fields.includes('size')) {
    parcelResponse.size = sizeTransformer(
      sqmToHaRounded(parcel.area_sqm),
      HECTARES
    )
  }

  if (fields.some((f) => f.startsWith('actions'))) {
    const mergedActions = mergeAgreementsTransformer(agreements, plannedActions)

    const actionsWithAvailability = await getActionsWithAvailability(
      parcel,
      mergedActions,
      showActionResults,
      preparedActions,
      compatibilityCheckFn,
      request.server.postgresDb,
      request.logger
    )

    parcelResponse.actions = actionsWithAvailability
  }

  return parcelResponse
}

/**
 * @import {LandParcelDb} from '~/src/features/parcel/parcel.d.js'
 * @import {AgreementAction} from '~/src/features/agreements/agreements.d.js'
 * @import {Logger} from '~/src/features/common/logger.d.js'
 * @import {Pool} from '~/src/features/common/postgres.d.js'
 * @import {PreparedActions} from '~/src/features/parcel/parcel.d.js'
 * @import {Action} from '~/src/features/actions/action.d.js'
 */
