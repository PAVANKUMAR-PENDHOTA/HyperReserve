const { Joi, objectId } = require('./common');
const env = require('../config/env');

const hold = {
  body: Joi.object({
    eventId: objectId,
    seatIds: Joi.array().items(Joi.string().hex().length(24)).min(1).max(env.MAX_HOLD_SEATS).unique().required(),
    holdSeconds: Joi.number().integer().min(30).max(900).default(env.HOLD_TTL_SECONDS)
  }).required()
};
const confirm = { params: Joi.object({ id: objectId }).required() };
const listAll = {
  query: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(500).default(100),
    status: Joi.string().valid('PENDING_PAYMENT', 'CONFIRMED', 'EXPIRED').optional()
  })
};

module.exports = { hold, confirm, listAll };
