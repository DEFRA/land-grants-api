import Joi from 'joi'
import { BOUNDARY_INTERSECTION_LAYER_NAMES } from '../../../../data-layers/constants/data_layer.js'

export default Joi.object({
  layerName: Joi.string()
    .valid(...BOUNDARY_INTERSECTION_LAYER_NAMES)
    .required(),
  caveatCode: Joi.string().required(),
  caveatDescription: Joi.string().required(),
  toleranceMeters: Joi.number()
})
