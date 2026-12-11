import { REQUIRED_RULE_DATA } from '~/src/features/rules-engine/services/requiredRuleData.js'
import { requireBaseAction } from '~/src/features/rules-engine/supplements.js'
import { sqmToHaRounded } from '~/src/features/common/helpers/measurement.js'

/**
 * @import { ActionRule } from '~/src/features/actions/action.d.js'
 * @import { RuleEngineApplication, RuleResultItem } from '~/src/features/rules-engine/rules.d.js'
 */

export const supplementFillsBaseActionArea = {
  requires: [
    { type: REQUIRED_RULE_DATA.AVAILABLE_AREA },
    { type: REQUIRED_RULE_DATA.SUPPLEMENT_BASE_ACTIONS }
  ],
  /**
   * The supplemental action must be able to fill the whole area of the base action; supplements
   * following this rule *must* be applied to the exact same area as their base action.
   * @param {RuleEngineApplication} application - The application to execute the rule on
   * @param {ActionRule} rule - The rule to execute
   * @returns {RuleResultItem} - The result of the rule
   */
  execute: (application, rule) => {
    const {
      actionCodeAppliedFor: code,
      allActions,
      landParcel: { availableArea },
      supplementBaseActions
    } = /** @type {Required<RuleEngineApplication>} */ (application)

    const { name, description } = rule
    const { baseActionCode } = supplementBaseActions

    const error = requireBaseAction(code, rule, supplementBaseActions)
    if (error) {
      return error
    }
    const baseAction = allActions.find(
      (action) => action.code === baseActionCode
    )
    if (!baseAction) {
      throw new Error(
        'Base action not found in application after validating base action rules'
      )
    }

    if (availableArea !== baseAction.quantity) {
      const available = `${sqmToHaRounded(availableArea)} ha`
      const base = `${sqmToHaRounded(baseAction.quantity)} ha`

      return {
        name,
        passed: false,
        description,
        reason: `${code} must be applied to the exact same area as its base action, ${baseActionCode}`,
        explanations: [
          {
            title: 'Base action area mismatch',
            lines: [
              `${code} had ${available} available but must fill the entire ${baseActionCode} area (${base})`
            ]
          }
        ]
      }
    }

    return {
      name,
      passed: true,
      description,
      reason: `${code} was applied to the exact same area as its base action, ${baseActionCode}`,
      explanations: [
        {
          title: 'Base action area matched',
          lines: [`${code} and its base, ${baseActionCode}, have the same area`]
        }
      ]
    }
  }
}
