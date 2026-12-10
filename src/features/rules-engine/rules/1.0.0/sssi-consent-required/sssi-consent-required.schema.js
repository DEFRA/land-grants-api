import Joi from 'joi'
import { SSSI } from '../../../../data-layers/constants/data_layer.js'

export default Joi.object({
  layerName: Joi.string().valid(SSSI).required(),
  caveatDescription: Joi.string().required(),
  tolerancePercent: Joi.number().required()
})
