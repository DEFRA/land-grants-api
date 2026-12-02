import { actionsByCompetingUnit } from '~/src/features/common/helpers/action-unit.js'
import { areaActionsTransformer } from '~/src/features/parcel/transformers/parcelActions.transformer.js'
import { findAvailableAreaWithinBaseActions } from '~/src/features/available-area/availableAreaWithinBaseActions.js'
import { getActionsForParcel } from './parcel.service.js'

const NO_BASE_CODES = new Set()

/**
 * The supplements of the selected base action, each with its availability.
 * Each supplement goes through the available area calculation the parcels
 * endpoint uses, with every other action selected on the parcel competing for
 * its land: other base actions, the other supplements (those without a SUPCO
 * row cannot overlap, but can sit side by side) and the existing agreements.
 * Its own selection counts as used, as on /parcels, so its availability is
 * what it could add on top of what is already selected. It is capped at what
 * the base action's area leaves it once the other supplements on it have their
 * share, and reported as /parcels reports any capped action.
 *
 * A planned supplement is on the base action when its baseActionCode names it, or
 * when it names none and the base action is one of its bases. Supplements on
 * another base action leave this one's area alone, but still compete for the
 * parcel's land.
 *
 * Like /parcels, this reports what is available rather than judging the
 * quantities selected: /application/validate checks those.
 * @param {object} params
 * @param {LandParcelDb} params.parcel - The parcel
 * @param {string} params.baseActionCode - The selected base action to list the supplements of
 * @param {SelectedAction[]} params.plannedActions - Every action selected on the parcel, the base action among them
 * @param {Action[]} params.enabledActions - The enabled actions, in display order
 * @param {Map<string, Set<string>>} params.baseCodesBySupplement - The base actions of each supplement
 * @param {Record<string, string | undefined>} params.unitByActionCode - The unit of each enabled action
 * @param {CompatibilityCheckFn} params.compatibilityCheckFn - The compatibility check
 * @param {() => Promise<AgreementAction[]>} params.getAgreements - Reads the current agreements on the parcel
 * @param {object} params.request - The hapi request, for its database and logger
 * @returns {Promise<object[]>} The supplements, shaped as the parcels endpoint shapes actions
 */
export async function getSupplementsWithAvailability({
  parcel,
  baseActionCode,
  plannedActions,
  enabledActions,
  baseCodesBySupplement,
  unitByActionCode,
  compatibilityCheckFn,
  getAgreements,
  request
}) {
  const isSupplementOfBase = (/** @type {string} */ code) =>
    baseCodesBySupplement.get(code)?.has(baseActionCode) ?? false

  // Only supplements we offer (enabled and displayed), as for hasSupplements on /parcels
  const supplementActions = enabledActions.filter(
    (action) => action.display && isSupplementOfBase(action.code)
  )
  if (supplementActions.length === 0) {
    return []
  }

  const agreements = await getAgreements()
  const onlyThisBase = new Set([baseActionCode])

  // Within the base action, a supplement can only sit on this base action
  const baseCodesOf = (/** @type {string} */ code) =>
    isSupplementOfBase(code) ? onlyThisBase : NO_BASE_CODES

  // The base action and the planned supplements on it, the only land and
  // actions of the calculation within the base action
  const onBaseAction = plannedActions.filter(
    (planned) =>
      planned.actionCode === baseActionCode ||
      (isSupplementOfBase(planned.actionCode) &&
        (planned.baseActionCode ?? baseActionCode) === baseActionCode)
  )
  const areaActionsOnBase = areaActionsTransformer(
    actionsByCompetingUnit(onBaseAction, unitByActionCode).area
  )

  // The most each supplement can have: the area of the base action not used
  // by the other supplements on it.
  const availableAreaCapSqm = Object.fromEntries(
    supplementActions.map((supplement) => [
      supplement.code,
      findAvailableAreaWithinBaseActions(
        supplement.code,
        areaActionsOnBase,
        baseCodesOf,
        compatibilityCheckFn
      ).availableAreaSqm
    ])
  )

  // One calculation for them all, so the parcel's data is read once
  const { actions } = await getActionsForParcel(
    parcel,
    {
      fields: ['actions'],
      plannedActions
    },
    false,
    {
      displayedActions: supplementActions,
      unitByActionCode,
      availableAreaCapSqm
    },
    compatibilityCheckFn,
    request,
    agreements
  )

  // Supplements have no supplements of their own, so the flag is dropped
  return actions.map((reported) => {
    const supplement = { ...reported }
    delete supplement.hasSupplements
    return supplement
  })
}

/**
 * @typedef {object} SelectedAction
 * @property {string} actionCode
 * @property {number} quantity
 * @property {string} unit
 * @property {string} [baseActionCode] - For a supplement, the base action it sits on
 */

/**
 * @import { Action } from '~/src/features/actions/action.d.js'
 * @import { AgreementAction } from '~/src/features/agreements/agreements.d.js'
 * @import { CompatibilityCheckFn } from '~/src/features/available-area/available-area.d.js'
 * @import { LandParcelDb } from '~/src/features/parcel/parcel.d.js'
 */
