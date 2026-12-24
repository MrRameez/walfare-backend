
export function errorHandler(err, _req, res, _next) {
  let statusCode = Number(err.statusCode) || 500;
  let message = err.message || 'Internal server error';

  if (statusCode < 400 || statusCode > 599) {
    statusCode = 500;
  }

  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    message = 'Uploaded image exceeds the 5 MB limit';
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'A duplicate record already exists';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(', ');
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid identifier format';
  }

  if (statusCode >= 500) {
    console.error('[FoodBridge AI Backend Error]', err);
    message = 'Internal server error';
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details ? { details: err.details } : {}),
  });
}
