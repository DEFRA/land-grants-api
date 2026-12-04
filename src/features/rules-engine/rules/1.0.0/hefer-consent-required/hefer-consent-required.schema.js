import Joi from 'joi'
import { DATA_LAYER_NAMES } from '~/src/features/data-layers/constants/data_layer.js'

export default Joi.object({
  layerName: Joi.string()
    .valid(...DATA_LAYER_NAMES)
    .required(),
  caveatDescription: Joi.string().required(),
  tolerancePercent: Joi.number().required()
})
