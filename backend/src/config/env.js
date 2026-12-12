// Central place for startup configuration checks.
// The server refuses to boot with a missing or weak security-critical setting
// instead of silently falling back to a value that ships in the source code.

const MIN_JWT_SECRET_LENGTH = 32;

export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return secret;
};

export const assertStartupEnv = () => {
  const problems = [];

  if (!process.env.JWT_SECRET) {
    problems.push('JWT_SECRET is missing');
  } else if (process.env.JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
    problems.push(`JWT_SECRET is too short (min ${MIN_JWT_SECRET_LENGTH} characters)`);
  }

  if (!process.env.MONGO_URI) {
    problems.push('MONGO_URI is missing');
  }

  if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_URL) {
    problems.push('CLIENT_URL is missing (needed for CORS in production)');
  }

  if (problems.length > 0) {
    console.error('Refusing to start: invalid environment configuration:');
    problems.forEach((p) => console.error(`  - ${p}`));
    console.error('See backend/.env.example and set real values before starting the server.');
    process.exit(1);
  }
};

export const getClientOrigins = () => {
  const raw = process.env.CLIENT_URL || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:5173');
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};
