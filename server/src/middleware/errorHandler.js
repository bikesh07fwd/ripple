import { AppError } from '../utils/AppError.js';

export function notFoundHandler(req, res) {
  throw new AppError(404, 'ROUTE_NOT_FOUND', `No route for ${req.method} ${req.baseUrl}${req.path}`);
}

// Turns errors from libraries into our own AppError.
function toAppError(error) {
  if (error instanceof AppError) return error;

  // Mongoose: an id in the URL is not a valid ObjectId.
  if (error.name === 'CastError') {
    return new AppError(400, 'INVALID_ID', 'The id in the URL is not valid');
  }
  // express.json(): the body is broken JSON, or too big.
  if (error.type === 'entity.parse.failed') {
    return new AppError(400, 'INVALID_JSON', 'The request body is not valid JSON');
  }
  if (error.type === 'entity.too.large') {
    return new AppError(413, 'BODY_TOO_LARGE', 'The request body is too large');
  }
  // Other bad requests that Express detects, such as a badly encoded URL.
  if (error.status >= 400 && error.status < 500) {
    return new AppError(error.status, 'BAD_REQUEST', 'The request could not be read');
  }

  // Anything else is a bug: log it, but don't show the details to the user.
  console.error(error);
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

// Express knows this is an error handler because it has 4 parameters.
export function errorHandler(error, req, res, next) {
  const { status, code, message, details } = toAppError(error);
  res.status(status).json({ error: { code, message, details } });
}
