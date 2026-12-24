import { AppError } from '../utils/AppError.js';

// Checks req.body against a Zod schema and replaces it with the clean result.
// Zod drops unknown fields, so clients cannot set things like `user`.
export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', details);
    }

    req.body = result.data;
    next();
  };
}
