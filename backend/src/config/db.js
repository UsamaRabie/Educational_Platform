import mongoose from 'mongoose';

export const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/alm_platform';
  try {
    const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.warn(`Primary connection failed (${error.message}). Attempting fallback to local MongoDB...`);
    try {
      const fallbackConn = await mongoose.connect('mongodb://127.0.0.1:27017/alm_platform', {
        serverSelectionTimeoutMS: 3000,
      });
      console.log(`MongoDB Connected via fallback: ${fallbackConn.connection.host}`);
      return fallbackConn;
    } catch (fallbackError) {
      console.error(`Error connecting to MongoDB: ${fallbackError.message}`);
      process.exit(1);
    }
  }
};
