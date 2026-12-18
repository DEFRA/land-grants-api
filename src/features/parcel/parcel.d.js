/**
 * @typedef {object} LandCover
 * @property {string} landCoverClassCode - The land cover class code
 * @property {number} areaSqm - The area in square meters for the land cover
 */

/**
 * @typedef {object} LandParcelDb
 * @property {number} id
 * @property {string} sheet_id
 * @property {string} parcel_id
 * @property {number} area_sqm
 * @property {number} area
 * @property {string} geom
 * @property {Date} last_updated
 */

/**
 * @typedef {object} LandParcelBoundary
 * @property {number} boundaryLengthMeters
 */

/**
 * The views of the enabled-action config that every parcel in a request shares.
 * Neither depends on the parcel, so a request works them out once.
 * @typedef {object} PreparedActions
 * @property {Action[]} displayedActions - The enabled actions this request reports
 * @property {Record<string, string|undefined>} unitByActionCode - Configured unit of measurement by action code
 * @property {Set<string>} [actionCodesWithSupplements] - Codes of displayed actions that are a base for at least one displayed supplement action
 * @property {Map<string, Set<string>>} [baseCodesBySupplement] - The base actions of each supplement, to keep each supplement within its base actions' land
 * @property {Record<string, number>} [availableAreaCapSqm] - The most an area action can have, in square metres, by action code, whatever the parcel leaves it: for a supplement, what its base actions leave it
 * @property {Record<string, AreaCapExplanation>} [areaCapExplanations] - By action code, the explanation section for its cap
 * @property {Record<string, SupplementBaseActions>} [supplementBaseActions] - By supplement code, the base action it is listed for and that action's area, for the supplement rules
 */

/**
 * The explanation section saying how an action's cap gives its available area.
 * @callback AreaCapExplanation
 * @param {number} parcelAvailableAreaSqm - What the land parcel leaves the action, in square metres
 * @returns {ExplanationSection} The section
 */

/**
 * @import { Action } from '~/src/features/actions/action.d.js'
 * @import { ExplanationSection } from '~/src/features/available-area/explanations.d.js'
 * @import { SupplementBaseActions } from '~/src/features/application/service/supplement-base-actions.js'
 */
