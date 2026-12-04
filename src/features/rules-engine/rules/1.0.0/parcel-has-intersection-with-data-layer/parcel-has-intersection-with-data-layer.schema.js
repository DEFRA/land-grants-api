import Joi from 'joi'
import { DATA_LAYER_NAMES } from '~/src/features/data-layers/constants/data_layer.js'

export default Joi.object({
  layerName: Joi.string()
    .valid(...DATA_LAYER_NAMES)
    .required(),
  minimumIntersectionPercent: Joi.number().required(),
  tolerancePercent: Joi.number().required(),
  failureMessage: Joi.string()
})
