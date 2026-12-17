import { getCompatibilityMatrix } from '~/src/features/compatibility-matrix/queries/getCompatibilityMatrix.query.js'
import {
  getActionCodesWithSupplements,
  getBaseCodesBySupplement
} from '~/src/features/compatibility-matrix/supplements.js'

/**
 * Creates a compatibility checking function from compatibility matrix rows.
 * Two actions can overlap when any row relates them; the rows are read only
 * for the types under which actions share land (BASECO, SUPBAS and SUPCO).
 *
 * A supplement shares land with a non-supplement as its base action does, so
 * its base action is checked in its place. Two supplements are checked against
 * each other (SUPCO). The order of the two actions makes no difference.
 * @param {CompatibilityMatrix[]} compatibilityMatrices
 * @param {Map<string, Set<string>>} baseCodesBySupplement - The base actions of each supplement
 * @returns {(action1: string, action2: string) => boolean}
 */
const compatibilityCheckFromMatrix = (
  compatibilityMatrices,
  baseCodesBySupplement
) => {
  const areRelated = (
    /** @type {string} */ action1,
    /** @type {string} */ action2
  ) =>
    compatibilityMatrices.some(
      (a) =>
        (a.optionCode === action2 && a.optionCodeCompat === action1) ||
        (a.optionCode === action1 && a.optionCodeCompat === action2)
    )

  const supplementSharesLandWith = (
    /** @type {Set<string>} */ baseCodes,
    /** @type {string} */ other
  ) => {
    // Every supplement enabled today has a single base action. One with several would
    // need the base action it is applied for on, which is not known here.
    const [baseCode] = baseCodes
    return baseCodes.has(other) || areRelated(baseCode, other)
  }

  return (action1, action2) => {
    const bases1 = baseCodesBySupplement.get(action1)
    const bases2 = baseCodesBySupplement.get(action2)

    // Scenario 1.1 (BASECO): action1=GRH8_26 && action2=CAGF1
    // Scenario 1.2 (SUPBAS): action1=GRH8_26 && action2=CLIG3_26
    if (bases1 && !bases2) {
      return supplementSharesLandWith(bases1, action2)
    }

    // Scenario 2 (SUPBAS): action1=CLIG3_26 && action2=GRH8_26
    if (bases2 && !bases1) {
      return supplementSharesLandWith(bases2, action1)
    }

    // Scenario 3 (SUPCO): action1=GRH7_26 && action2=GRH8_26
    // Scenario 4 (BASECO): action1=CLIG3_26 && action2=CAGF1
    return areRelated(action1, action2)
  }
}

/**
 * Reads the compatibility matrix once and builds the compatibility check and
 * the base actions of each supplement, for validating an application and for
 * listing the supplements of base actions.
 * @param {Logger} logger
 * @param {Pool} db
 * @returns {Promise<{ compatibilityCheckFn: (action1: string, action2: string) => boolean, baseCodesBySupplement: Map<string, Set<string>> }>}
 */
export const createValidationLookups = async (logger, db) => {
  const compatibilityMatrices = await getCompatibilityMatrix(logger, db)
  const baseCodesBySupplement = getBaseCodesBySupplement(compatibilityMatrices)
  return {
    compatibilityCheckFn: compatibilityCheckFromMatrix(
      compatibilityMatrices,
      baseCodesBySupplement
    ),
    baseCodesBySupplement
  }
}

/**
 * Reads the compatibility matrix once and builds both the compatibility check
 * and the set of actions that have supplements.
 * @param {Logger} logger
 * @param {Pool} db
 * @param {string[]} supportedActionCodes - The action codes we currently support (all enabled actions, including supplemental only)
 * @returns {Promise<{ compatibilityCheckFn: (action1: string, action2: string) => boolean, actionCodesWithSupplements: Set<string> }>}
 */
export const createCompatibilityLookups = async (
  logger,
  db,
  supportedActionCodes
) => {
  const compatibilityMatrices = await getCompatibilityMatrix(logger, db)
  const baseCodesBySupplement = getBaseCodesBySupplement(compatibilityMatrices)
  return {
    compatibilityCheckFn: compatibilityCheckFromMatrix(
      compatibilityMatrices,
      baseCodesBySupplement
    ),
    actionCodesWithSupplements: getActionCodesWithSupplements(
      compatibilityMatrices,
      supportedActionCodes
    )
  }
}

/**
 * @import { Logger } from '~/src/features/common/logger.d.js'
 * @import { Pool } from '~/src/features/common/postgres.d.js'
 * @import { CompatibilityMatrix } from '~/src/features/compatibility-matrix/compatibility-matrix.d.js'
 */
