import { sqmToHaRounded } from '~/src/features/common/helpers/measurement.js'

/**
 * The explanation section for a supplement capped at its base action: the base
 * action and its area, and that the supplement cannot have more of it than is
 * left. The supplements selected on the base action are named, as those it
 * cannot stack with take their area from it, and those it can stack with
 * (SUPCO) leave it. It starts with the available area reported: the smaller of
 * what the land parcel and the base action leave it.
 * Added after the land parcel's sections.
 * @param {string} code - The supplement
 * @param {object} baseAction
 * @param {string} baseAction.code - The base action it sits on
 * @param {number} baseAction.areaSqm - The base action's area selected on the land parcel, in square metres
 * @param {string[]} stacksWith - The supplements selected on the base action it can stack with
 * @param {string[]} cannotStackWith - The supplements selected on the base action it cannot stack with
 * @param {number} availableAreaSqm - The supplement's available area, as reported, in square metres
 * @returns {ExplanationSection} The section
 */
export const supplementBaseActionSection = (
  code,
  { code: baseActionCode, areaSqm },
  stacksWith,
  cannotStackWith,
  availableAreaSqm
) => ({
  title: `Available area for supplement ${code} within base action ${baseActionCode}`,
  content: [
    `The available area for ${code} is ${sqmToHaRounded(availableAreaSqm)} ha.`,
    `${code} is a supplement of ${baseActionCode}, which is selected on ${sqmToHaRounded(areaSqm)} ha.`,
    `The available area for ${code} cannot be more than the applied area of ${baseActionCode}.`,
    ...(cannotStackWith.length > 0
      ? [
          `${code} cannot overlap with ${cannotStackWith.join(', ')}, also applied on ${baseActionCode}, so the area ${cannotStackWith.length > 1 ? 'they use' : 'it uses'} is not available to ${code}.`
        ]
      : []),
    ...(stacksWith.length > 0
      ? [
          `${code} can overlap with ${stacksWith.join(', ')}, also applied on ${baseActionCode}.`
        ]
      : [])
  ]
})

/**
 * @import { ExplanationSection } from '~/src/features/available-area/explanations.d.js'
 */
