import Boom from '@hapi/boom'
import { statusCodes } from '~/src/features/common/constants/status-codes.js'
import {
  badRequestResponseSchema,
  errorResponseSchema,
  internalServerErrorResponseSchema
} from '~/src/features/common/schema/index.js'
import {
  parcelSupplementsSchema,
  parcelSupplementsSuccessResponseSchema
} from '~/src/features/parcel/schema/2.0.0/parcel-supplements.schema.js'
import { getDataAndValidateRequest } from '../../validation/2.0.0/parcel.validation.js'
import { createValidationLookups } from '~/src/features/available-area/compatibilityMatrix.js'
import { getSupplementsWithAvailability } from '../../service/2.0.0/supplements.service.js'
import { getUnitByActionCode } from '~/src/features/common/helpers/action-unit.js'
import {
  getAgreements,
  agreementsForParcel
} from '~/src/features/agreements/repo.js'
import { expiredActionsFilter } from '~/src/features/agreements/transformers/filters.js'
import {
  logBusinessError,
  logInfo,
  logValidationWarn
} from '~/src/features/common/helpers/logging/log-helpers.js'

/**
 * The current agreements on the parcel, as /parcels reads them.
 * @param {import('@hapi/hapi').Request} request - Hapi request object
 * @param {string} sbi - The business owning the parcel
 * @param {LandParcelDb} parcel - The parcel
 * @param {string} defraIdToken - The end user's Defra ID token
 * @returns {Promise<AgreementAction[]>} The parcel's current agreements
 */
const getCurrentAgreements = async (request, sbi, parcel, defraIdToken) => {
  const agreements = await getAgreements(
    sbi,
    [[parcel.parcel_id, parcel.sheet_id]],
    { type: 'external', value: defraIdToken },
    // @ts-expect-error - postgresDb
    request.server.postgresDb,
    request.logger
  )

  return agreementsForParcel(agreements, {
    parcelId: parcel.parcel_id,
    sheetId: parcel.sheet_id
  }).filter((agreementAction) => expiredActionsFilter(agreementAction))
}

/**
 * Validate that each planned action given a base action is a supplement of it.
 * @param {PlannedAction[]} plannedActions - Every action selected on the parcel
 * @param {Map<string, Set<string>>} baseCodesBySupplement - The base actions of each supplement
 * @returns {undefined | import('@hapi/boom').Boom} The error, if one is given a base action it is not a supplement of
 */
const validatePlannedSupplements = (plannedActions, baseCodesBySupplement) => {
  const misplaced = plannedActions.find(
    (p) =>
      p.baseActionCode !== undefined &&
      !baseCodesBySupplement.get(p.actionCode)?.has(p.baseActionCode)
  )

  return misplaced
    ? Boom.badRequest(
        `${misplaced.actionCode} is not a supplement of ${misplaced.baseActionCode}`
      )
    : undefined
}

/**
 * The parcel and the supplements of the base action, each with its
 * availability, or the error when the request asks for something we can't give.
 * @param {import('@hapi/hapi').Request} request - Hapi request object
 * @param {ParcelSupplementsPayload} payload - The request payload
 * @param {string} defraIdToken - The end user's Defra ID token
 * @param {object} context - The log context
 * @returns {Promise<{parcel: LandParcelDb, supplements: object[]} | import('@hapi/boom').Boom>} The parcel and its supplements, or the error
 */
const findSupplements = async (
  request,
  { sbi, parcelId, baseActionCode, plannedActions, fields = [] },
  defraIdToken,
  context
) => {
  const validationResponse = await getDataAndValidateRequest(
    [parcelId],
    request
  )

  if (validationResponse.errors && validationResponse.errors.length > 0) {
    logValidationWarn(request.logger, {
      operation: 'Parcel supplements validation',
      errors: validationResponse.errors,
      context
    })
    return Boom.notFound(validationResponse.errors.join(', '))
  }

  const { enabledActions } = validationResponse

  if (!enabledActions.some((a) => a.code === baseActionCode)) {
    return Boom.notFound(`Base action not found: ${baseActionCode}`)
  }

  const { compatibilityCheckFn, baseCodesBySupplement } =
    await createValidationLookups(
      request.logger,
      // @ts-expect-error - postgresDb
      request.server.postgresDb
    )

  const plannedSupplementsError = validatePlannedSupplements(
    plannedActions,
    baseCodesBySupplement
  )
  if (plannedSupplementsError) {
    return plannedSupplementsError
  }

  const [parcel] = validationResponse.parcels

  const supplements = await getSupplementsWithAvailability({
    parcel,
    baseActionCode,
    plannedActions,
    enabledActions,
    baseCodesBySupplement,
    unitByActionCode: getUnitByActionCode(enabledActions),
    compatibilityCheckFn,
    showActionResults: fields.includes('actions.results'),
    // Read only when the base action has supplements to work out
    getAgreements: () =>
      getCurrentAgreements(request, sbi, parcel, defraIdToken),
    request
  })

  return { parcel, supplements }
}

/**
 * ParcelSupplementsController
 * Returns the supplementary actions of a selected base action on a land parcel
 * @satisfies {Partial<ServerRoute>}
 */
const ParcelSupplementsControllerV2 = {
  options: {
    tags: ['api'],
    description: 'Get the supplementary actions for the selected base action',
    notes:
      "Returns the supplements of the selected base action on the land parcel, each with its availability: how much it could cover, given every other action selected on the parcel (the supplements among them) and the business's existing agreements, and no more than what the base action has left for it once the supplements on it have their share. Like /parcels, it reports what is available and does not judge the quantities selected: /application/validate checks those. With fields ['actions.results'], each supplement's results explain how its available area was worked out, ending with its base action's area. The base action must be in plannedActions, as an area, and each planned supplement can name the base action it sits on (baseActionCode).",
    validate: {
      payload: parcelSupplementsSchema
    },
    response: {
      status: {
        200: parcelSupplementsSuccessResponseSchema,
        400: badRequestResponseSchema,
        404: errorResponseSchema,
        500: internalServerErrorResponseSchema
      }
    }
  },

  /**
   * Handler function for parcel supplements
   * @param {import('@hapi/hapi').Request} request - Hapi request object
   * @param {import('@hapi/hapi').ResponseToolkit} h - Hapi response toolkit
   * @returns {Promise<import('@hapi/hapi').ResponseObject | import('@hapi/boom').Boom>} Supplements response
   */
  handler: async (request, h) => {
    const payload = /** @type {ParcelSupplementsPayload} */ (request.payload)
    const { parcelId, baseActionCode, plannedActions } = payload
    const context = {
      parcelId,
      baseActionCode,
      plannedActions: plannedActions
        .map((planned) => planned.actionCode)
        .join(',')
    }

    try {
      logInfo(request.logger, {
        category: 'parcel',
        message: 'Fetch parcel supplements',
        context
      })

      const defraIdToken = /** @type {string} */ (
        request.headers['x-forwarded-authorization']
      )
      if (!defraIdToken) {
        return Boom.unauthorized('X-Forwarded-Authorization is required')
      }

      const found = await findSupplements(
        request,
        payload,
        defraIdToken,
        context
      )
      if (Boom.isBoom(found)) {
        return found
      }

      const { parcel, supplements } = found

      return h
        .response({
          message: 'success',
          parcelId: parcel.parcel_id,
          sheetId: parcel.sheet_id,
          baseActionCode,
          supplements
        })
        .code(statusCodes.ok)
    } catch (error) {
      logBusinessError(request.logger, {
        operation: 'Fetch parcel supplements',
        error,
        context
      })
      return Boom.internal('Error fetching parcel supplements')
    }
  }
}

export { ParcelSupplementsControllerV2 }

/**
 * @import { ServerRoute } from '@hapi/hapi'
 * @import { AgreementAction } from '~/src/features/agreements/agreements.d.js'
 * @import { LandParcelDb } from '~/src/features/parcel/parcel.d.js'
 * @import { PlannedAction, ParcelSupplementsPayload } from '~/src/features/parcel/schema/2.0.0/parcel-supplements.schema.js'
 */
