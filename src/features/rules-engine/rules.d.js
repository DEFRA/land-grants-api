/**
 * @import { LandActionEntry } from '~/src/features/payment/payment.d.js'
 * @import { BoundaryIntersections } from '~/src/features/data-layers/data-layers.d.js'
 * @import { SupplementBaseActions } from '~/src/features/application/service/supplement-base-actions.js'
 */

/**
 * @typedef {object} Explanation
 * @property {string} title
 * @property {string[]} lines
 */

/**
 * @typedef {object} Caveat
 * @property {string} code
 * @property {string} description
 * @property {object} metadata
 */

/**
 * @typedef {object} RuleResultItem
 * @property {string} name
 * @property {string} description
 * @property {boolean} passed
 * @property {string} reason
 * @property {Explanation[]} explanations
 * @property {Caveat} [caveat]
 */

/**
 * @typedef {object} RulesResult
 * @property {boolean} passed
 * @property {RuleResultItem[]} results
 */

/**
 * @typedef {object} LandParcel
 * @property {number|null} [availableAreaSqm]
 * @property {number} [parcelSizeSqm]
 * @property {number} [availability]
 * @property {BoundaryLength|null} [boundaryLength]
 * @property {any[] | undefined} [existingAgreements]
 * @property {object} [intersections]
 * @property {{landCoverClassCode:string, areaSqm: number}[]} [landCovers]
 * @property {Partial<BoundaryIntersections>|null} [boundaryIntersections]
 * @property {object | null} [availableArea]
 */

/**
 * The parcel perimeter and the length already committed to incompatible
 * actions, so a caseworker can tell an unreadable boundary from an
 * over-committed one when availability is zero. Null for non-linear actions.
 * @typedef {object} BoundaryLength
 * @property {number} totalMeters
 * @property {number} incompatibleMeters
 */

/**
 * @typedef {object} RuleEngineApplication
 * @property {string} [parcelId]
 * @property {string} [sheetId]
 * @property {string} [actionCode]
 * @property {number|string} [oldWoodlandAreaSqm]
 * @property {number|string|null} [newWoodlandAreaSqm]
 * @property {number|string} [totalParcelAreaSqm]
 * @property {number} [totalAvailableArea]
 * @property {number|string} [appliedForQuantity]
 * @property {string} [applicationUnitOfMeasurement]
 * @property {string} [actionCodeAppliedFor]
 * @property {LandParcel} [landParcel]
 * @property {{landCoverClassCode: string, landCoverCode: string}[]} [actionLandCovers]
 * @property {SupplementBaseActions} [supplementBaseActions] - For a supplement, its base actions and those applied for on the parcel
 * @property {LandActionEntry[]} [allActions] - All actions in the application, for actions which require referencing other action areas
 */

/**
 * @typedef {object} RuleExecutor
 * @property {Function} execute
 */
