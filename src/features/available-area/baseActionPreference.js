/**
 * Which base action each existing supplement goes on, when it could sit on
 * more than one: the base action its `baseActionCode` names, then the largest,
 * with what does not fit going on the next largest.
 *
 * This is a preference, not a limit: a supplement that cannot go on its
 * preferred base action (it is not eligible for that land, or another action
 * needs it) goes on the next one, rather than making the calculation
 * infeasible. Each preference is a stage, solved in turn before the target
 * action's area is maximised, so that no stage gives up what an earlier one
 * placed.
 */

/**
 * The area of each existing supplement that names the base action it sits on,
 * by supplement and base action. Read from the actions before those with the
 * same code are added together, as one supplement can be on several bases.
 * @param {ActionWithArea[]} existingActions
 * @returns {Map<string, Map<string, number>>} supplement -> base action -> area in square metres
 */
export function namedBaseAreas(existingActions) {
  /** @type {Map<string, Map<string, number>>} */
  const areas = new Map()
  for (const { actionCode, areaSqm, baseActionCode } of existingActions) {
    if (!baseActionCode) continue
    const byBase = areas.get(actionCode) ?? new Map()
    byBase.set(baseActionCode, (byBase.get(baseActionCode) ?? 0) + areaSqm)
    areas.set(actionCode, byBase)
  }
  return areas
}

/**
 * The base actions in order of size, largest first. Those of the same size
 * share a tier, so the calculation can use either.
 * @param {ActionWithArea[]} bases
 * @returns {string[][]} The codes in each tier
 */
function tiersBySize(bases) {
  const sizes = [...new Set(bases.map((base) => base.areaSqm))].sort(
    (a, b) => b - a
  )
  return sizes.map((size) =>
    bases.filter((base) => base.areaSqm === size).map((base) => base.actionCode)
  )
}

/**
 * Adds to the LP model how much of each supplement is on each of its base
 * actions, and returns the stages to maximise, in order. Supplements with
 * fewer than two base actions on the parcel have no choice, so add nothing.
 *
 * The target action has no area yet, so it comes after the existing base
 * actions, unless the supplement names it.
 * @param {{constraints: object, variables: {[key: string]: object}}} model - mutated to add variables and constraints
 * @param {object} params
 * @param {{label: string, code: string}} params.target - The target action
 * @param {ActionWithArea[]} params.existingActions - One per action code
 * @param {Map<string, Map<string, number>>} params.namedAreas - From namedBaseAreas
 * @param {Map<string, number[]>} params.eligibility
 * @param {(label: string) => Set<string>} params.baseCodesOf - The base actions of a supplement, by its label
 * @returns {string[]} The attributes to maximise, in order
 */
export function addBaseActionPreferences(
  model,
  { target, existingActions, namedAreas, eligibility, baseCodesOf }
) {
  const { constraints, variables } = model
  /** @type {Set<string>} */
  const stages = new Set()
  let tierCount = 0

  const areaVariable = (label, lcIdx) =>
    variables[label === target.label ? `t_${lcIdx}` : `x_${label}_${lcIdx}`]

  for (const { actionCode: supplement } of existingActions) {
    const baseCodes = baseCodesOf(supplement)
    const existingBases = existingActions.filter(
      (other) =>
        other.actionCode !== supplement && baseCodes.has(other.actionCode)
    )
    const bases = existingBases.map((base) => base.actionCode)
    if (baseCodes.has(target.code)) bases.push(target.label)
    if (bases.length < 2) continue

    const tiers = tiersBySize(existingBases)
    tierCount = Math.max(tierCount, tiers.length)

    // The supplement's area on each land cover is shared out between its bases
    for (const lcIdx of eligibility.get(supplement) ?? []) {
      const shareKey = `on_bases_${supplement}_lc_${lcIdx}`
      constraints[shareKey] = { equal: 0 }
      areaVariable(supplement, lcIdx)[shareKey] = -1
    }

    for (const base of bases) {
      const tier = tiers.findIndex((codes) => codes.includes(base))
      // The target can share its code with an existing action, which is then
      // the one named
      const baseCode =
        base === target.label && !bases.includes(target.code)
          ? target.code
          : base
      const namedArea = namedAreas.get(supplement)?.get(baseCode)
      const namedKey = `named_${supplement}_on_${base}`

      for (const lcIdx of eligibility.get(supplement) ?? []) {
        const baseArea = areaVariable(base, lcIdx)
        if (!baseArea) continue

        const withinKey = `on_${base}_${supplement}_lc_${lcIdx}`
        constraints[withinKey] = { max: 0 }
        baseArea[withinKey] = -1
        variables[`on_${supplement}_${base}_${lcIdx}`] = {
          [`on_bases_${supplement}_lc_${lcIdx}`]: 1,
          [withinKey]: 1,
          ...(tier >= 0 && { [`base_tier_${tier}`]: 1 }),
          ...(namedArea && { [namedKey]: -1 })
        }
      }

      // Only the area that names the base action is preferred there; the rest
      // goes by size
      if (namedArea) {
        stages.add('base_named')
        constraints[namedKey] = { max: 0 }
        constraints[`${namedKey}_area`] = { max: namedArea }
        variables[namedKey] = {
          [namedKey]: 1,
          [`${namedKey}_area`]: 1,
          base_named: 1
        }
      }
    }
  }

  for (let tier = 0; tier < tierCount; tier++) {
    stages.add(`base_tier_${tier}`)
  }
  return [...stages]
}

/**
 * @import { ActionWithArea } from './available-area.d.js'
 */
