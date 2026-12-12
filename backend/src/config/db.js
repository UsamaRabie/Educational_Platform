import mongoose from 'mongoose';

export const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MONGO_URI is not configured. Refusing to start without a database connection string.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    // No silent fallback: running on an empty local database in production is worse
    // than failing loudly here.
    console.error(`Error connecting to MongoDB (${uri.replace(/\/\/[^@]*@/, '//***@')}): ${error.message}`);
    process.exit(1);
  }
};
