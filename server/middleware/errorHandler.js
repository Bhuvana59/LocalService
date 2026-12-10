/**
 * Central Express error handling middleware.
 * Any route or controller that calls next(err) ends up here,
 * keeping error responses consistent across the entire API.
 */
function errorHandler(err, req, res, next) {
  // Log full error on the server for debugging
  console.error('[API Error]', err);

  const requestedStatus = err.statusCode || err.status;
  const statusCode =
    Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus <= 599
      ? requestedStatus
      : 500;
  const message =
    statusCode < 500
      ? err.message || 'The request could not be completed.'
      : 'Something went wrong on the server. Please try again.';

  res.status(statusCode).json({
    success: false,
    message,
  });
}

module.exports = errorHandler;
