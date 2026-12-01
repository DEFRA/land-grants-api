import {
  logDatabaseError,
  logInfo
} from '~/src/features/common/helpers/logging/log-helpers.js'
import { compatibilityMatrixTransformer } from '../transformers/compatibility-matrix.transformer.js'
import { LAND_SHARING_COMPATIBILITY_TYPES } from '../constants/compatibility-types.js'

/**
 * The latest year's rows of the types under which actions share land.
 * @param {Logger} logger
 * @param {Pool} db
 * @returns {Promise<CompatibilityMatrix[]>}
 */
async function getCompatibilityMatrix(logger, db) {
  let client
  try {
    client = await db.connect()

    const query = `WITH year (year) as (
        SELECT DISTINCT year
        FROM compatibility_matrix
        ORDER BY (year)::numeric DESC
        LIMIT 1
    )
    SELECT
        id,
        option_code,
        option_code_compat,
        year,
        type
    FROM compatibility_matrix
    WHERE
        year in (select year from year)
    AND type = ANY ($1)`
    const result = await client.query(query, [LAND_SHARING_COMPATIBILITY_TYPES])

    logInfo(logger, {
      category: 'database',
      message: 'Get compatibility matrix'
    })

    return result?.rows.map(compatibilityMatrixTransformer)
  } catch (error) {
    logDatabaseError(logger, {
      operation: 'Get compatibility matrix',
      error
    })
    return []
  } finally {
    if (client) {
      client.release()
    }
  }
}

export { getCompatibilityMatrix }

/**
 * @import { CompatibilityMatrix } from '../compatibility-matrix.d.js'
 * @import { Logger } from '~/src/features/common/logger.d.js'
 * @import { Pool } from '~/src/features/common/postgres.d.js'
 */
