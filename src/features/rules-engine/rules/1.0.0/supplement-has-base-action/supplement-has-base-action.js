import { REQUIRED_RULE_DATA } from '~/src/features/rules-engine/services/requiredRuleData.js'
import { requireBaseAction } from '~/src/features/rules-engine/supplements.js'

/**
 * @import { RuleEngineApplication, RuleResultItem } from '~/src/features/rules-engine/rules.d.js'
 * @import { ActionRule } from '~/src/features/actions/action.d.js'
 */

// A supplement says which of its base actions it is applied to, and that base
// action is applied for on the same parcel, in the same application.

/**
 * @param {RuleEngineApplication} application - The application to execute the rule on
 * @param {ActionRule} rule - The rule to execute
 * @returns {RuleResultItem} - The result of the rule
 */
export const supplementHasBaseAction = {
  requires: [
    // It depends on what is applied for on the parcel, so /parcels can't run it
    { type: REQUIRED_RULE_DATA.APPLIED_FOR_QUANTITY },
    { type: REQUIRED_RULE_DATA.SUPPLEMENT_BASE_ACTION }
  ],
  execute: (application, rule) => {
    const { actionCodeAppliedFor: code, supplementBaseActions } =
      /** @type {Required<RuleEngineApplication>} */ (application)
    const { baseActionCode } = supplementBaseActions
    const { name, description } = rule

    const error = requireBaseAction(code, rule, supplementBaseActions)
    if (error) {
      return error
    }

    return {
      name,
      passed: true,
      description,
      reason: `${code} is applied for alongside its base action, ${baseActionCode}`,
      explanations: [
        {
          title: 'Base action',
          lines: [
            `${code} is a supplement of ${baseActionCode}, applied for on this land parcel.`
          ]
        }
      ]
    }
  }
}
