import { REQUIRED_RULE_DATA } from '~/src/features/rules-engine/services/requiredRuleData.js'

/**
 * @import { RuleEngineApplication, RuleResultItem } from '~/src/features/rules-engine/rules.d.js'
 * @import { ActionRule } from '~/src/features/actions/action.d.js'
 */

export const boundaryIntersectionWithDataLayer = {
  requires: [{ type: REQUIRED_RULE_DATA.BOUNDARY_INTERSECTION }],
  /**
   * @param {RuleEngineApplication} application - The application to execute the rule on
   * @param {ActionRule} rule - The rule to execute
   * @returns {RuleResultItem} - The result of the rule
   */
  execute: (application, rule) => {
    const { layerName, toleranceMeters = 0 } = rule.config ?? {}
    const base = { name: rule.name, description: rule.description }

    if (!layerName) {
      return {
        ...base,
        passed: false,
        reason: 'Missing config for boundary intersection with data layer',
        explanations: [
          {
            title: 'Boundary intersection',
            lines: ['No layerName is configured for this rule']
          }
        ]
      }
    }

    const title = `${layerName} boundary check`
    const intersection =
      application?.landParcel?.boundaryIntersections?.[layerName]

    if (intersection == null) {
      return {
        ...base,
        passed: false,
        reason: `A boundary intersection with the ${layerName} layer was not provided in the application data`,
        explanations: [{ title, lines: [] }]
      }
    }

    const { intersectingLengthMeters, boundaryLengthMeters } = intersection
    const hasIntersection = intersectingLengthMeters > toleranceMeters

    return {
      ...base,
      passed: !hasIntersection,
      reason: hasIntersection
        ? `Parcel has boundary intersection with ${layerName} layer`
        : `Parcel has no boundary intersection with ${layerName} layer`,
      explanations: [
        {
          title,
          lines: [
            `The parcel boundary is (${boundaryLengthMeters} m) and (${intersectingLengthMeters} m) of it is inside the ${layerName} layer. The tolerance is (${toleranceMeters} m).`
          ]
        }
      ]
    }
  }
}
