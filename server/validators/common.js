const Joi = require('joi');
const validator = require('validator');

const objectId = Joi.string().hex().length(24).required();
const email = Joi.string().trim().lowercase().max(254).custom((value, helpers) => {
  return validator.isEmail(value) ? value : helpers.error('string.email');
}).required();

module.exports = { Joi, objectId, email };
