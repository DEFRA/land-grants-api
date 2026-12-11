import { supplementBaseActionProblem } from '~/src/features/application/service/supplement-base-actions.js'

/**
 * @import { ActionRule } from '~/src/features/actions/action.d.js'
 * @import { RuleResultItem } from '~/src/features/rules-engine/rules.d.js'
 * @import { SupplementBaseActions } from '~/src/features/application/service/supplement-base-actions.js'
 */

const EXPLANATION_TITLE = 'Base action'

/**
 * Require a base action on the parcel to allow a supplement to be applied. Provide a full error
 * response if missing
 * @param {string} code - The action code
 * @param {ActionRule} rule - Rule details to return in error responses
 * @param {SupplementBaseActions} supplementBaseActions - Base action details in the application
 * @returns {RuleResultItem|null} - A rule result to provide to the user if supplement is missing
 */
export function requireBaseAction(code, rule, supplementBaseActions) {
  const { baseCodes } = supplementBaseActions
  const { name, description } = rule

  if (baseCodes.length === 0) {
    return {
      name,
      passed: false,
      description,
      reason: `${code} is not a supplement of any action`,
      explanations: [
        {
          title: EXPLANATION_TITLE,
          lines: [`${code} has no base action in the compatibility matrix.`]
        }
      ]
    }
  }

  const problem = supplementBaseActionProblem(code, supplementBaseActions)
  if (problem) {
    return {
      name,
      passed: false,
      description,
      reason: problem.reason,
      explanations: [{ title: EXPLANATION_TITLE, lines: [problem.line] }]
    }
  }

  return null
}
