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

// The attributes maximised at each stage
const NAMED_STAGE = 'base_named'
const tierStage = (/** @type {number} */ tier) => `base_tier_${tier}`

const namedKeyOf = (
  /** @type {string} */ supplement,
  /** @type {string} */ base
) => `named_${supplement}_on_${base}`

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
    if (!baseActionCode) {
      continue
    }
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
 * The base actions on the parcel that a supplement can sit on, each with its
 * size tier and the area that names it. The target action has no area yet, so
 * it has no tier.
 * @param {string} supplement
 * @param {PreferenceParams} params
 * @returns {{bases: BaseChoice[], tierCount: number}}
 */
function basesOf(
  supplement,
  { target, existingActions, namedAreas, baseCodesOf }
) {
  const baseCodes = baseCodesOf(supplement)
  const named = namedAreas.get(supplement)
  const tiers = tiersBySize(
    existingActions.filter(
      ({ actionCode }) => actionCode !== supplement && baseCodes.has(actionCode)
    )
  )

  /** @type {BaseChoice[]} */
  const bases = existingActions.flatMap(({ actionCode }) => {
    const tier = tiers.findIndex((codes) => codes.includes(actionCode))
    return tier === -1
      ? []
      : [{ label: actionCode, tier, namedArea: named?.get(actionCode) }]
  })

  if (baseCodes.has(target.code)) {
    // The target can share its code with an existing action, which is then the
    // one named
    const isExisting = bases.some((base) => base.label === target.code)
    bases.push({
      label: target.label,
      namedArea: isExisting ? undefined : named?.get(target.code)
    })
  }

  return { bases, tierCount: tiers.length }
}

/**
 * Shares out the supplement's area on each land cover between its base actions.
 * @param {LpModel} model - mutated to add constraints
 * @param {string} supplement
 * @param {number[]} landCovers - The indices of those the supplement can use
 */
function addShares({ constraints, variables }, supplement, landCovers) {
  for (const lcIdx of landCovers) {
    const shareKey = `on_bases_${supplement}_lc_${lcIdx}`
    constraints[shareKey] = { equal: 0 }
    variables[`x_${supplement}_${lcIdx}`][shareKey] = -1
  }
}

/**
 * Adds how much of the supplement is on one of its base actions, on each land
 * cover both can use: no more than the base action has there.
 * @param {LpModel} model - mutated to add variables and constraints
 * @param {string} supplement
 * @param {BaseChoice} base
 * @param {number[]} landCovers - The indices of those the supplement can use
 * @param {string} targetLabel
 */
function addAreaOnBase(
  { constraints, variables },
  supplement,
  { label, tier, namedArea },
  landCovers,
  targetLabel
) {
  const baseVariable = label === targetLabel ? 't' : `x_${label}`
  const preferences = {
    ...(tier !== undefined && { [tierStage(tier)]: 1 }),
    ...(namedArea && { [namedKeyOf(supplement, label)]: -1 })
  }

  for (const lcIdx of landCovers) {
    const baseArea = variables[`${baseVariable}_${lcIdx}`]
    if (baseArea) {
      const withinKey = `on_${label}_${supplement}_lc_${lcIdx}`
      constraints[withinKey] = { max: 0 }
      baseArea[withinKey] = -1
      variables[`on_${supplement}_${label}_${lcIdx}`] = {
        [`on_bases_${supplement}_lc_${lcIdx}`]: 1,
        [withinKey]: 1,
        ...preferences
      }
    }
  }
}

/**
 * Prefers the base action for the area that names it only; the rest goes by
 * size.
 * @param {LpModel} model - mutated to add a variable and constraints
 * @param {string} supplement
 * @param {BaseChoice} base
 */
function addNamedArea(
  { constraints, variables },
  supplement,
  { label, namedArea }
) {
  const namedKey = namedKeyOf(supplement, label)
  constraints[namedKey] = { max: 0 }
  constraints[`${namedKey}_area`] = { max: namedArea }
  variables[namedKey] = {
    [namedKey]: 1,
    [`${namedKey}_area`]: 1,
    [NAMED_STAGE]: 1
  }
}

/**
 * Adds to the LP model how much of each supplement is on each of its base
 * actions, and returns the stages to maximise, in order. Supplements with
 * fewer than two base actions on the parcel have no choice, so add nothing.
 *
 * The target action has no area yet, so it comes after the existing base
 * actions, unless the supplement names it.
 * @param {LpModel} model - mutated to add variables and constraints
 * @param {PreferenceParams} params
 * @returns {string[]} The attributes to maximise, in order
 */
export function addBaseActionPreferences(model, params) {
  const { target, existingActions, eligibility } = params
  let hasNamedArea = false
  let mostTiers = 0

  for (const { actionCode: supplement } of existingActions) {
    const { bases, tierCount } = basesOf(supplement, params)
    if (bases.length < 2) {
      continue
    }

    const landCovers = eligibility.get(supplement) ?? []
    mostTiers = Math.max(mostTiers, tierCount)
    addShares(model, supplement, landCovers)

    for (const base of bases) {
      addAreaOnBase(model, supplement, base, landCovers, target.label)
      if (base.namedArea) {
        hasNamedArea = true
        addNamedArea(model, supplement, base)
      }
    }
  }

  const tierStages = Array.from({ length: mostTiers }, (_, tier) =>
    tierStage(tier)
  )
  return hasNamedArea ? [NAMED_STAGE, ...tierStages] : tierStages
}

/**
 * @typedef {object} LpModel
 * @property {object} constraints
 * @property {{[key: string]: object}} variables
 */

/**
 * @typedef {object} PreferenceParams
 * @property {{label: string, code: string}} target - The target action
 * @property {ActionWithArea[]} existingActions - One per action code
 * @property {Map<string, Map<string, number>>} namedAreas - From namedBaseAreas
 * @property {Map<string, number[]>} eligibility - The land covers each action can use, by its label
 * @property {(label: string) => Set<string>} baseCodesOf - The base actions of a supplement, by its label
 */

/**
 * @typedef {object} BaseChoice
 * @property {string} label - The base action's label in the model
 * @property {number} [tier] - Its place by size, 0 the largest; none for the target
 * @property {number} [namedArea] - The area of the supplement that names it, in square metres
 */

/**
 * @import { ActionWithArea } from './available-area.d.js'
 */
