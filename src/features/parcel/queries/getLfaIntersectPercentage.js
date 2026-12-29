import {
  DATA_LAYER_TYPES,
  LESS_FAVOURED_AREAS
} from '~/src/features/data-layers/constants/data_layer.js'
import { getIntersectPercentage } from '~/src/features/parcel/queries/getIntersectPercentage.js'
import { lessFavouredAreaRefCodes } from '~/src/features/parcel/constants/less_favoured_areas.js'

async function getLfaIntersectPercentage(sheetId, parcelId, db, logger) {
  return getIntersectPercentage(
    {
      sheetId,
      parcelId,
      refCodes: lessFavouredAreaRefCodes[LESS_FAVOURED_AREAS],
      dataLayerType: DATA_LAYER_TYPES.less_favoured_areas,
      operationName: 'Get LFA intersect percentage'
    },
    db,
    logger
  )
}

export { getLfaIntersectPercentage }
