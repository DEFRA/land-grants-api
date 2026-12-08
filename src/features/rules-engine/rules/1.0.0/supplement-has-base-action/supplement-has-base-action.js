import { supplementBaseActionProblem } from '~/src/features/application/service/supplement-base-actions.js'
import { REQUIRED_RULE_DATA } from '~/src/features/rules-engine/services/requiredRuleData.js'

/**
 * @import { RuleEngineApplication, RuleResultItem } from '~/src/features/rules-engine/rules.d.js'
 * @import { ActionRule } from '~/src/features/actions/action.d.js'
 */

// A supplement says which of its base actions it is applied to, and that base
// action is applied for on the same parcel, in the same application.

const EXPLANATION_TITLE = 'Base action'

/**
 * @param {RuleEngineApplication} application - The application to execute the rule on
 * @param {ActionRule} rule - The rule to execute
 * @returns {RuleResultItem} - The result of the rule
 */
export const supplementHasBaseAction = {
  requires: [
    // It depends on what is applied for on the parcel, so /parcels can't run it
    { type: REQUIRED_RULE_DATA.APPLIED_FOR_QUANTITY },
    { type: REQUIRED_RULE_DATA.SUPPLEMENT_BASE_ACTIONS }
  ],
  execute: (application, rule) => {
    const { actionCodeAppliedFor: code, supplementBaseActions } =
      /** @type {Required<RuleEngineApplication>} */ (application)
    const { baseCodes, baseActionCode } = supplementBaseActions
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

    return {
      name,
      passed: true,
      description,
      reason: `${code} is applied for alongside its base action, ${baseActionCode}`,
      explanations: [
        {
          title: EXPLANATION_TITLE,
          lines: [
            `${code} is a supplement of ${baseActionCode}, applied for on this land parcel.`
          ]
        }
      ]
    }
  }
}
