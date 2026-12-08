import { findAvailableAreaWithinBaseActions } from '~/src/features/available-area/availableAreaWithinBaseActions.js'
import { listOf } from '~/src/features/common/helpers/list-of.js'
import { sqmToHaRounded } from '~/src/features/common/helpers/measurement.js'
import { supplementBaseActionSection } from '~/src/features/parcel/service/2.0.0/supplement-explanation.js'
import { otherAreaActionsOnParcel } from './get-available-area.js'

/**
 * A supplement's base actions, from the compatibility matrix, the base action
 * the request says it is applied to (`baseActionCode`), and that base action
 * as applied for on the same parcel in the same application. Agreements don't
 * count: the base action has to be applied for alongside the supplement.
 *
 * Each supplement is applied to a single base action, so the same supplement
 * on two base actions is two actions, each with its own base.
 * @param {Pick<ActionRequest, 'code' | 'baseActionCode'>} action - The supplement applied for
 * @param {Omit<LandAction, 'sbi'>} landAction - The parcel and every action applied for on it
 * @param {Action[]} actions - All enabled actions
 * @param {Map<string, Set<string>>} baseCodesBySupplement - The base actions of each supplement
 * @returns {SupplementBaseActions} Its base actions
 */
export const getSupplementBaseActions = (
  action,
  landAction,
  actions,
  baseCodesBySupplement
) => {
  const baseCodes = [...(baseCodesBySupplement.get(action.code) ?? [])]
  // Name only the base actions we offer, unless we offer none of them
  const enabledBaseCodes = baseCodes.filter((code) =>
    actions.some((a) => a.code === code)
  )
  const { baseActionCode } = action

  // The base action it is applied to, when it is one of its bases, as its
  // available area calculation is given it
  const onParcel = baseCodes.includes(baseActionCode ?? '')
    ? otherAreaActionsOnParcel(action, landAction, actions).filter(
        (other) => other.actionCode === baseActionCode
      )
    : []

  return {
    baseCodes: enabledBaseCodes.length > 0 ? enabledBaseCodes : baseCodes,
    baseActionCode,
    baseAction:
      onParcel.length > 0
        ? {
            actionCode: /** @type {string} */ (baseActionCode),
            areaSqm: onParcel.reduce((total, base) => total + base.areaSqm, 0)
          }
        : null
  }
}

/**
 * Why a supplement has no base action to sit on, or null when it has one: it
 * does not say which base action it is applied to, the base action it names is
 * not one of its bases, or that base action is not applied for on the parcel.
 * @param {string} code - The supplement
 * @param {SupplementBaseActions} supplementBaseActions - Its base actions
 * @returns {{ reason: string, line: string } | null} The reason, and the line explaining it
 */
export const supplementBaseActionProblem = (
  code,
  { baseCodes, baseActionCode, baseAction }
) => {
  if (!baseActionCode) {
    const validClause = `Valid base actions for this supplement are ${listOf(baseCodes, 'or')}`
    return {
      reason: `${code} must be applied to a base action`,
      line: `${code} is a supplemental action but has not been applied to a base. ${validClause}`
    }
  }

  if (!baseCodes.includes(baseActionCode)) {
    return {
      reason: `${code} cannot be applied to ${baseActionCode}, as it is not one of its base actions`,
      line: `${code} is a supplement of ${listOf(baseCodes, 'or')}, not of ${baseActionCode}.`
    }
  }

  if (!baseAction) {
    return {
      reason: `${code} requires the base action ${baseActionCode} on the same land parcel`,
      line: `${code} is applied to ${baseActionCode}, which is not applied for on this land parcel in this application.`
    }
  }

  return null
}

const NO_BASE_CODES = new Set()

/**
 * How much of the area of the base action a supplement is applied to is left
 * for it, once the other supplements applied to that base action have their
 * share. Supplements with a SUPCO row can stack on the same land; those
 * without one cannot overlap, but can sit side by side. Supplements applied to
 * another base action leave it alone. Without a base action of its own on the
 * parcel, nothing is left.
 * @param {Pick<ActionRequest, 'code' | 'baseActionCode'>} action - The supplement applied for
 * @param {Omit<LandAction, 'sbi'>} landAction - The parcel and every action applied for on it
 * @param {Action[]} actions - All enabled actions
 * @param {Map<string, Set<string>>} baseCodesBySupplement - The base actions of each supplement
 * @param {CompatibilityCheckFn} compatibilityCheckFn - The compatibility check
 * @returns {number} The area left for it, in square metres
 */
export const getAreaLeftWithinBaseActions = (
  action,
  landAction,
  actions,
  baseCodesBySupplement,
  compatibilityCheckFn
) => {
  const { baseActionCode } = action
  const isSupplementOfBase = (/** @type {string} */ code) =>
    !!baseCodesBySupplement.get(code)?.has(baseActionCode ?? '')

  if (!baseActionCode || !isSupplementOfBase(action.code)) {
    return 0
  }

  // The base action and the other supplements applied to it, the only land
  // and actions of the calculation
  const onBaseAction = landAction.actions.filter(
    (other) =>
      other.code === baseActionCode ||
      (isSupplementOfBase(other.code) &&
        other.baseActionCode === baseActionCode)
  )
  const onlyThisBase = new Set([baseActionCode])

  return findAvailableAreaWithinBaseActions(
    action.code,
    otherAreaActionsOnParcel(
      action,
      { ...landAction, actions: onBaseAction },
      actions
    ),
    (code) => (isSupplementOfBase(code) ? onlyThisBase : NO_BASE_CODES),
    compatibilityCheckFn
  ).availableAreaSqm
}

/**
 * A supplement can cover no more land than the base action it is applied to
 * leaves it, once the other supplements on it have their share, so cap its
 * available area at that.
 * Without a base action of its own on the parcel, that area is 0.
 * The section added to the explanations says why, worded as on
 * /parcels/supplements.
 * @param {AvailableArea} availableArea - What the parcel leaves the supplement
 * @param {string} code - The supplement
 * @param {SupplementBaseActions} supplementBaseActions - Its base actions
 * @param {number} areaLeftWithinBaseActionsSqm - What its base action leaves it, in square metres
 * @returns {AvailableArea} The smaller of the two
 */
export const capSupplementAtBaseActions = (
  availableArea,
  code,
  supplementBaseActions,
  areaLeftWithinBaseActionsSqm
) => {
  const { baseCodes, baseActionCode, baseAction } = supplementBaseActions
  const availableAreaSqm = Math.min(
    availableArea.availableAreaSqm,
    areaLeftWithinBaseActionsSqm
  )

  // The same section /parcels/supplements gives, naming the base action it is
  // applied to, or, without one, those it could sit on
  const section = supplementBaseActionSection(
    code,
    {
      code: baseActionCode ?? listOf(baseCodes, 'or'),
      areaSqm: baseAction?.areaSqm ?? 0,
      areaLeftSqm: areaLeftWithinBaseActionsSqm
    },
    availableArea.availableAreaSqm
  )
  const problem = supplementBaseActionProblem(code, supplementBaseActions)

  return {
    ...availableArea,
    availableAreaSqm,
    availableAreaHectares: sqmToHaRounded(availableAreaSqm),
    explanations: [
      ...(availableArea.explanations ?? []),
      {
        ...section,
        content: section.content.map((line, index) =>
          index === 1 && problem ? problem.line : line
        )
      }
    ]
  }
}

/**
 * @typedef {{ availableAreaSqm: number, availableAreaHectares?: number, explanations?: object[] }} AvailableArea
 */

/**
 * @typedef {object} SupplementBaseActions
 * @property {string[]} baseCodes - The codes of its base actions
 * @property {string} [baseActionCode] - The base action the request says it is applied to
 * @property {{ actionCode: string, areaSqm: number } | null} baseAction - That base action, applied for on the parcel, when it is one of its bases
 */

/**
 * @import { ActionRequest } from '~/src/features/application/application.d.js'
 * @import { Action } from '~/src/features/actions/action.d.js'
 * @import { CompatibilityCheckFn } from '~/src/features/available-area/available-area.d.js'
 * @import { LandAction } from '~/src/features/payment/payment.d.js'
 */
