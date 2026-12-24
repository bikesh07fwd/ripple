const REQUIRED = ['MONGODB_URI', 'JWT_SECRET'];

// Fail at startup with a clear message, not later on the first request.
export function checkEnv() {
  const missing = REQUIRED.filter((name) => !process.env[name]);

  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(', ')}. See .env.example`);
  }
}
