const { Joi, objectId } = require('./common');

const seat = Joi.object({
  seatNumber: Joi.string().trim().min(1).max(30).required(),
  priceMinor: Joi.number().integer().min(1).default(100),
  section: Joi.string().trim().max(60).default('GENERAL'),
  row: Joi.string().trim().max(20).allow('').default(''),
  column: Joi.number().integer().min(1).allow(null).default(null),
  x: Joi.number().allow(null).default(null),
  y: Joi.number().allow(null).default(null)
});
const create = { body: Joi.object({
  name: Joi.string().trim().min(2).max(160).required(),
  venue: Joi.string().trim().min(2).max(200).required(),
  totalSeats: Joi.number().integer().min(1).max(100000).required(),
  svgMapConfig: Joi.object().unknown(true).default({}),
  startsAt: Joi.date().iso().allow(null).default(null),
  status: Joi.string().valid('DRAFT', 'PUBLISHED').default('DRAFT'),
  seats: Joi.array().items(seat).min(1).max(100000).unique((a, b) => a.seatNumber === b.seatNumber).required()
}).required() };
const update = {
  params: Joi.object({ id: objectId }),
  body: Joi.object({
    name: Joi.string().trim().min(2).max(160),
    venue: Joi.string().trim().min(2).max(200),
    svgMapConfig: Joi.object().unknown(true),
    startsAt: Joi.date().iso().allow(null),
    status: Joi.string().valid('DRAFT', 'PUBLISHED', 'CANCELLED')
  }).min(1).required()
};
const byId = { params: Joi.object({ id: objectId }).required() };

module.exports = { create, update, byId };
