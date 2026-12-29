const { Joi, email } = require('./common');

const register = {
  body: Joi.object({
    name: Joi.string().trim().min(2).max(100).required(),
    email,
    password: Joi.string().min(12).max(128).required()
  }).required()
};
const login = {
  body: Joi.object({ email, password: Joi.string().min(1).max(128).required() }).required()
};

module.exports = { register, login };
