const { Joi, objectId } = require('./common');
const assignRole = { body: Joi.object({ userId: objectId, roleName: Joi.string().valid('ADMIN', 'EVENT_MANAGER', 'CUSTOMER', 'SUPPORT').required() }).required() };
module.exports = { assignRole };
