import { sqmToHaRounded } from '~/src/features/common/helpers/measurement.js'

/**
 * The explanation section for a supplement capped at its base action: its
 * available area, the smaller of what the land parcel and the base action
 * leave it, then the base action and its area, which it cannot have more of.
 * Added after the land parcel's sections.
 * @param {string} code - The supplement
 * @param {object} baseAction
 * @param {string} baseAction.code - The base action it sits on
 * @param {number} baseAction.areaSqm - The base action's area selected on the land parcel, in square metres
 * @param {number} baseAction.areaLeftSqm - What the supplements selected on it leave the supplement, in square metres
 * @param {number} parcelAvailableAreaSqm - What the land parcel leaves the supplement, in square metres
 * @returns {ExplanationSection} The section
 */
export const supplementBaseActionSection = (
  code,
  { code: baseActionCode, areaSqm, areaLeftSqm },
  parcelAvailableAreaSqm
) => ({
  title: `Available area for supplement ${code} within base action ${baseActionCode}`,
  content: [
    `The available area for ${code} is ${sqmToHaRounded(Math.min(parcelAvailableAreaSqm, areaLeftSqm))} ha.`,
    `${code} is a supplement of ${baseActionCode}, which is applied to ${sqmToHaRounded(areaSqm)} ha.`,
    `The available area for ${code} cannot be more than the applied area of ${baseActionCode}.`
  ]
})

/**
 * @import { ExplanationSection } from '~/src/features/available-area/explanations.d.js'
 */
