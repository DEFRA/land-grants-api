import { getCompatibilityMatrix } from '~/src/features/compatibility-matrix/queries/getCompatibilityMatrix.query.js'
import {
  getActionCodesWithSupplements,
  getBaseCodesBySupplement
} from '~/src/features/compatibility-matrix/supplements.js'

/**
 * Creates a compatibility checking function from compatibility matrix rows.
 * Two actions can overlap when any row relates them; the rows are read only
 * for the types under which actions share land (BASECO, SUPBAS and SUPCO).
 * When a supplement is checked against a non-supplement, uses the supplement's
 * base action's compatibility with that action instead.
 * @param {CompatibilityMatrix[]} compatibilityMatrices
 * @param {Map<string, Set<string>>} baseCodesBySupplement - Map of supplement to its base actions
 * @returns {(action1: string, action2: string) => boolean}
 */
const compatibilityCheckFromMatrix = (
  compatibilityMatrices,
  baseCodesBySupplement
) => {
  return (action1, action2) => {
    const action1Bases = baseCodesBySupplement?.get(action1)
    const action2Bases = baseCodesBySupplement?.get(action2)

    // Case 1: Supplement vs Base (action1=SUP, action2=BASE)
    // A supplement's compatibility with a non-supplement base is checked via its base action.
    // Rule: SUP vs BASE → Check BASE(SUP) vs BASE (BASECO)
    // Code Replacement: action1 (SUP) is replaced with its base action
    if (action1Bases && action1Bases.size > 0 && !action2Bases) {
      // If action2 is the base of action1, they can always overlap (SUPBAS relationship)
      if (action1Bases.has(action2)) {
        return true
      }
      // Otherwise: replace action1 with its base and check base-to-base compatibility (BASECO)
      const baseOfAction1 = Array.from(action1Bases)[0]
      return compatibilityMatrices.some(
        (a) =>
          (a.optionCode === action2 && a.optionCodeCompat === baseOfAction1) ||
          (a.optionCode === baseOfAction1 && a.optionCodeCompat === action2)
      )
    }

    // Case 2: Base vs Supplement (action1=BASE, action2=SUP)
    // Check for BASECO and SUPBAS entries directly without replacement.
    // Rule: BASE vs SUP → Check BASE vs SUP directly (BASECO + SUPBAS)
    // Code Replacement: None - check the matrix as-is (bidirectional)
    if (action2Bases && action2Bases.size > 0 && !action1Bases) {
      // If action1 is the base of action2, they can always overlap (SUPBAS relationship)
      if (action2Bases.has(action1)) {
        return true
      }
      // Otherwise: check BASE vs SUP directly in matrix (finds both BASECO and SUPBAS entries)
      return compatibilityMatrices.some(
        (a) =>
          (a.optionCode === action1 && a.optionCodeCompat === action2) ||
          (a.optionCode === action2 && a.optionCodeCompat === action1)
      )
    }

    // Case 3: Supplement vs Supplement (action1=SUP, action2=SUP)
    // Check supplement-to-supplement compatibility directly.
    // Rule: SUP vs SUP → Check SUP vs SUP directly (SUPCO)
    // Code Replacement: None - check the matrix as-is (bidirectional)
    if (action1Bases && action2Bases) {
      return compatibilityMatrices.some(
        (a) =>
          (a.optionCode === action1 && a.optionCodeCompat === action2) ||
          (a.optionCode === action2 && a.optionCodeCompat === action1)
      )
    }

    // Case 4: Base vs Base (action1=BASE, action2=BASE)
    // Check base-to-base compatibility directly.
    // Rule: BASE vs BASE → Check BASE vs BASE directly (BASECO)
    // Code Replacement: None - check the matrix as-is (bidirectional)
    return compatibilityMatrices.some(
      (a) =>
        (a.optionCode === action1 && a.optionCodeCompat === action2) ||
        (a.optionCode === action2 && a.optionCodeCompat === action1)
    )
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
