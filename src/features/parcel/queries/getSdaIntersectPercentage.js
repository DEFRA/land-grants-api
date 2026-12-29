import {
  DATA_LAYER_TYPES,
  SEVERELY_DISADVANTAGED_AREA
} from '~/src/features/data-layers/constants/data_layer.js'
import { getIntersectPercentage } from '~/src/features/parcel/queries/getIntersectPercentage.js'
import { lessFavouredAreaRefCodes } from '~/src/features/parcel/constants/less_favoured_areas.js'

async function getSdaIntersectPercentage(sheetId, parcelId, db, logger) {
  return getIntersectPercentage(
    {
      sheetId,
      parcelId,
      refCodes: lessFavouredAreaRefCodes[SEVERELY_DISADVANTAGED_AREA],
      dataLayerType: DATA_LAYER_TYPES.less_favoured_areas,
      operationName: 'Get SDA intersect percentage'
    },
    db,
    logger
  )
}

export { getSdaIntersectPercentage }
