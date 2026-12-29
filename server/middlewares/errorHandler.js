const { isCelebrateError } = require('celebrate');
const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError(404, 'Not Found', `No route matches ${req.method} ${req.originalUrl}.`, 'ROUTE_NOT_FOUND'));
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  let status = error.status || error.statusCode || 500;
  let title = error.title || 'Internal Server Error';
  let detail = error.detail || error.message || 'An unexpected error occurred.';
  let code = error.code || 'INTERNAL_ERROR';
  let extensions = error.extensions || {};

  if (isCelebrateError(error)) {
    status = 400;
    title = 'Request Validation Failed';
    code = 'VALIDATION_ERROR';
    const details = [];
    for (const [segment, joiError] of error.details.entries()) {
      for (const item of joiError.details) details.push({ field: `${segment}.${item.path.join('.')}`, message: item.message });
    }
    detail = 'One or more request fields are invalid.';
    extensions = { errors: details };
  } else if (error.name === 'ValidationError') {
    status = 400; title = 'Validation Failed'; code = 'MONGOOSE_VALIDATION_ERROR';
    extensions = { errors: Object.values(error.errors || {}).map((item) => ({ field: item.path, message: item.message })) };
    detail = 'The submitted data failed model validation.';
  } else if (error.code === 11000) {
    status = 409; title = 'Conflict'; code = 'DUPLICATE_RESOURCE';
    detail = 'A record with one of the supplied unique values already exists.';
  }

  if (status >= 500) {
    console.error(error);
    detail = process.env.NODE_ENV === 'production' ? 'An unexpected server error occurred.' : detail;
  }

  const body = {
    type: `https://httpstatuses.com/${status}`,
    title,
    status,
    detail,
    instance: req.originalUrl,
    code,
    ...extensions
  };
  res.status(status).type('application/problem+json').json(body);
}

module.exports = { notFound, errorHandler };
