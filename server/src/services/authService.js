import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { isDuplicateKeyError } from '../utils/isDuplicateKeyError.js';

const SALT_ROUNDS = 10;
const TOKEN_LIFETIME = '1d';

function createSession(user) {
  const token = jwt.sign({}, process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: TOKEN_LIFETIME,
  });
  return { token, user: { id: user.id, email: user.email } };
}

export async function register({ email, password }) {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const user = await User.create({ email, passwordHash });
    return createSession(user);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'This email is already registered');
    }
    throw error;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = user && (await bcrypt.compare(password, user.passwordHash));

  // The same message for both cases, so we don't say which one was wrong.
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  }

  return createSession(user);
}

// Returns the user id stored in the token.
export function verifyToken(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).sub;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError(401, 'TOKEN_EXPIRED', 'Your session has expired, please log in again');
    }
    throw new AppError(401, 'INVALID_TOKEN', 'Please log in again');
  }
}
