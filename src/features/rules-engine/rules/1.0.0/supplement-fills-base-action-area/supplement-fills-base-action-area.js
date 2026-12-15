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
    { type: REQUIRED_RULE_DATA.SUPPLEMENT_BASE_ACTION }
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
      landParcel: { availableArea },
      supplementBaseActions
    } = /** @type {Required<RuleEngineApplication>} */ (application)

    const { name, description } = rule
    const { baseAction, baseActionCode } = supplementBaseActions
    const { availableAreaSqm, availableAreaHectares } = availableArea

    const error = requireBaseAction(code, rule, supplementBaseActions)
    if (error) {
      return error
    }

    const base = `${sqmToHaRounded(baseAction?.areaSqm)} ha`

    if (availableAreaSqm !== baseAction?.areaSqm) {
      return {
        name,
        passed: false,
        description,
        reason: `${code} must be applied to the exact same area as its base action, ${baseActionCode}`,
        explanations: [
          {
            title: 'Base action area mismatch',
            lines: [
              `${code} had ${availableAreaHectares} ha available but must fill the entire ${baseActionCode} area (${base})`
            ]
          }
        ]
      }
    }

    return {
      name,
      passed: true,
      description,
      reason: `${code} has ${base} available, which is the exact same area as its base action, ${baseActionCode}`,
      explanations: [
        {
          title: 'Base action area matched',
          lines: [`${code} and its base, ${baseActionCode}, have the same area`]
        }
      ]
    }
  }
}
