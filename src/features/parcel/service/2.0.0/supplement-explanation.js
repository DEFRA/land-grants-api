import { sqmToHaRounded } from '~/src/features/common/helpers/measurement.js'

/**
 * The explanation section for a supplement capped at its base action: the base
 * action and its area, what the supplements already selected on it leave, and
 * how that and what the land parcel leaves give the supplement's available area.
 * Added after the land parcel's sections, so following them all gives the area
 * the endpoint reports.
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
) => {
  const areaLeftHa = sqmToHaRounded(areaLeftSqm)
  const usedSqm = areaSqm - areaLeftSqm

  return {
    title: 'Base action',
    content: [
      `${code} is a supplement of ${baseActionCode}, which is selected on ${sqmToHaRounded(areaSqm)} ha of this land parcel.`,
      `The available area for ${code} cannot be more than the area of ${baseActionCode} left to it.`,
      usedSqm > 0
        ? `The supplements already selected on ${baseActionCode}, other than any ${code} can stack with, use ${sqmToHaRounded(usedSqm)} ha of it, leaving ${areaLeftHa} ha.`
        : `No supplement selected on ${baseActionCode} uses any of it, leaving ${areaLeftHa} ha.`,
      `Available area for ${code}: ${sqmToHaRounded(Math.min(parcelAvailableAreaSqm, areaLeftSqm))} ha, the smaller of the ${sqmToHaRounded(parcelAvailableAreaSqm)} ha the land parcel leaves it and the ${areaLeftHa} ha left of ${baseActionCode}.`
    ]
  }
}

/**
 * @import { ExplanationSection } from '~/src/features/available-area/explanations.d.js'
 */
