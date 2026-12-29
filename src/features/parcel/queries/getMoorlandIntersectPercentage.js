import {
  DATA_LAYER_TYPES,
  MOORLAND
} from '~/src/features/data-layers/constants/data_layer.js'
import { getIntersectPercentage } from '~/src/features/parcel/queries/getIntersectPercentage.js'
import { lessFavouredAreaRefCodes } from '~/src/features/parcel/constants/less_favoured_areas.js'

async function getMoorlandIntersectPercentage(sheetId, parcelId, db, logger) {
  return getIntersectPercentage(
    {
      sheetId,
      parcelId,
      refCodes: lessFavouredAreaRefCodes[MOORLAND],
      dataLayerType: DATA_LAYER_TYPES.less_favoured_areas,
      operationName: 'Get moorland intersect percentage'
    },
    db,
    logger
  )
}

export { getMoorlandIntersectPercentage }
