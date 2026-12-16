/**
 * @typedef {object} ApplicationData
 * @property {ActionRequest} action
 * @property {Action[]} actions
 * @property {LandAction} landAction
 * @property {any[] | undefined} agreements
 * @property {Function} compatibilityCheckFn
 * @property {string | undefined} unit
 * @property {number} appliedForQuantity
 * @property {AvailableLength} [availableLength] - Worked out before the rules run, for a linear action
 * @property {Map<string, Set<string>>} [baseCodesBySupplement] - The base actions of each supplement, for the supplement rules
 */

/**
 * @typedef {object} RequirementContext
 * @property {Pick<ActionRequest, 'code'>} action
 * @property {Action[]} actions
 * @property {Omit<LandAction, 'sbi'>} landAction
 * @property {any[] | undefined} agreements
 * @property {Function} compatibilityCheckFn
 * @property {string | undefined} [unit]
 * @property {number} [appliedForQuantity]
 * @property {AvailableLength} [availableLength] - Worked out before the rules run, for a linear action
 * @property {Map<string, Set<string>>} [baseCodesBySupplement] - The base actions of each supplement, for the supplement rules
 * @property {SupplementBaseActions} [supplementBaseActions] - Worked out before the rules run by /parcels/supplements: the supplement's base action, and its area
 * @property {number} [areaCapSqm] - Worked out before the rules run by /parcels/supplements: what the base action leaves the supplement, in square metres
 * @property {object} db
 * @property {object} logger
 */

/**
 * @typedef {object} Explanation
 * @property {string} title
 * @property {string[]} lines
 */

/**
 * @import { ActionRequest } from '~/src/features/application/application.d.js'
 * @import { LandAction } from '~/src/features/payment/payment.d.js'
 * @import { Action } from '~/src/features/actions/action.d.js'
 * @import { AvailableLength } from '~/src/features/available-length/available-length.d.js'
 * @import { SupplementBaseActions } from '~/src/features/application/service/supplement-base-actions.js'
 */
