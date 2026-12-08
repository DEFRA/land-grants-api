/**
 * @typedef {object} LandAction
 * @property {string} sheetId
 * @property {string} parcelId
 * @property {number} sbi
 * @property {LandActionEntry[]} actions
 */

/**
 * @typedef {object} LandActionEntry
 * @property {string} code
 * @property {number} quantity
 * @property {string} [baseActionCode] - For a supplement, the base action it is applied to
 */

/**
 * @typedef {object} PaymentCalculateRequestPayload
 * @property {Date} [startDate] - Optional start date for the payment calculation
 * @property {string} [sbi] - Optional Single Business Identifier
 * @property {LandAction[]} landActions - Array of land actions with sheet ID, parcel ID, and associated actions
 */
