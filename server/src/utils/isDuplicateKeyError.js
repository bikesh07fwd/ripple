// MongoDB uses code 11000 when a write breaks a unique index.
export function isDuplicateKeyError(error) {
  return error.code === 11000;
}
