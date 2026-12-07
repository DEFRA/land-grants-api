import { getIntersectPercentage } from '~/src/features/parcel/queries/getIntersectPercentage.js'
import { DATA_LAYER_TYPES } from '~/src/features/data-layers/constants/data_layer.js'
import { SDA_REF_CODES } from '../constants/less_favoured_areas.js'

async function getSdaIntersectPercentage(sheetId, parcelId, db, logger) {
  return getIntersectPercentage(
    {
      sheetId,
      parcelId,
      refCodes: SDA_REF_CODES,
      dataLayerType: DATA_LAYER_TYPES.less_favoured_areas,
      operationName: 'Get SDA intersect percentage'
    },
    db,
    logger
  )
}

export { getSdaIntersectPercentage }
