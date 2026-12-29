export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.isOperational ? err.message : 'Something went wrong on the server.';

  // Map common Mongoose / JSON parsing errors to friendly 4xx responses.
  if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload is too large.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    const firstErr = Object.values(err.errors || {})[0];
    message = firstErr?.message || 'Validation failed.';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'An account with this email already exists.';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier format.';
  }

  if (statusCode >= 500) {
    console.error('[error]', err);
  }

  const body = { error: message };
  if (err.details) {
    body.details = err.details;
  }
  res.status(statusCode).json(body);
}
