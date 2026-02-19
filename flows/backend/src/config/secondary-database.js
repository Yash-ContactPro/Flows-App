import mongoose from "mongoose";
import dotenv from 'dotenv';
dotenv.config();
export const secondaryConnection = mongoose.createConnection(
  process.env.SECONDARY_MONGO_URI || 'mongodb://172.31.2.79:27017/flows_db',
  {
    maxPoolSize: 5,
  }
);

secondaryConnection.on('connected', () => {
  console.log('Secondary MongoDB connected');
});

secondaryConnection.on('error', err => {
  console.error('Secondary MongoDB error:', err);
});


