/**
 * Puts each existing supplement on the base action its `baseActionCode` names,
 * for the area that names it. The rest of its area is left to the calculation,
 * which puts it on whichever base action leaves the most area for the target.
 *
 * This is a preference, not a limit: a supplement that cannot go on the base
 * action it names (it is not eligible for that land, or another action needs
 * it) goes on another one, rather than making the calculation infeasible. It
 * is maximised before the target action's area, so that the target does not
 * move a supplement off the base action it names.
 */

/** The attribute that adds up the supplement area on the base actions named */
export const ON_NAMED_BASES = 'on_named_bases'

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
 * The base actions on the parcel that a supplement names, each with the area
 * that names it. None when it has fewer than two base actions on the parcel,
 * as it then has no choice between them.
 * @param {string} supplement
 * @param {PreferenceParams} params
 * @returns {NamedBase[]}
 */
function namedBasesOf(
  supplement,
  { target, existingActions, namedAreas, baseCodesOf }
) {
  const baseCodes = baseCodesOf(supplement)
  const bases = existingActions
    .filter(
      ({ actionCode }) => actionCode !== supplement && baseCodes.has(actionCode)
    )
    .map(({ actionCode }) => ({ label: actionCode, code: actionCode }))

  if (baseCodes.has(target.code)) {
    bases.push(target)
  }
  if (bases.length < 2) {
    return []
  }

  return [...(namedAreas.get(supplement) ?? [])].flatMap(([code, areaSqm]) => {
    // The target can share its code with an existing action, which comes first
    // and is then the one named
    const base = bases.find((other) => other.code === code)
    return base ? [{ label: base.label, areaSqm }] : []
  })
}

/**
 * Adds to the LP model how much of a supplement is on a base action it names,
 * on each land cover both can use: no more than the base action has there, and
 * no more in total than the area that names it.
 * @param {LpModel} model - mutated to add variables and constraints
 * @param {string} supplement
 * @param {NamedBase} base
 * @param {number[]} landCovers - The indices of those the supplement can use
 * @param {string} targetLabel
 */
function addAreaOnNamedBase(
  { constraints, variables },
  supplement,
  { label, areaSqm },
  landCovers,
  targetLabel
) {
  const baseVariable = label === targetLabel ? 't' : `x_${label}`
  const namedKey = `named_${supplement}_on_${label}`
  constraints[namedKey] = { max: areaSqm }

  for (const lcIdx of landCovers) {
    const baseArea = variables[`${baseVariable}_${lcIdx}`]
    if (!baseArea) {
      continue
    }
    const withinBaseKey = `${namedKey}_lc_${lcIdx}`
    constraints[withinBaseKey] = { max: 0 }
    baseArea[withinBaseKey] = -1

    // Shared by the base actions named, so no area counts for two of them
    const withinSupplementKey = `named_${supplement}_lc_${lcIdx}`
    constraints[withinSupplementKey] = { max: 0 }
    variables[`x_${supplement}_${lcIdx}`][withinSupplementKey] = -1

    variables[`on_${supplement}_${label}_${lcIdx}`] = {
      [namedKey]: 1,
      [withinBaseKey]: 1,
      [withinSupplementKey]: 1,
      [ON_NAMED_BASES]: 1
    }
  }
}

/**
 * Adds to the LP model how much of each supplement is on the base actions it
 * names, as the `ON_NAMED_BASES` attribute.
 * @param {LpModel} model - mutated to add variables and constraints
 * @param {PreferenceParams} params
 * @returns {boolean} Whether there is any such area to maximise
 */
export function addNamedBasePreference(model, params) {
  const { target, existingActions, eligibility } = params
  let hasNamedBase = false

  for (const { actionCode: supplement } of existingActions) {
    const landCovers = eligibility.get(supplement) ?? []
    for (const base of namedBasesOf(supplement, params)) {
      hasNamedBase = true
      addAreaOnNamedBase(model, supplement, base, landCovers, target.label)
    }
  }

  return hasNamedBase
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
 * @typedef {object} NamedBase
 * @property {string} label - The base action's label in the model
 * @property {number} areaSqm - The area of the supplement that names it, in square metres
 */

/**
 * @import { ActionWithArea } from './available-area.d.js'
 */
