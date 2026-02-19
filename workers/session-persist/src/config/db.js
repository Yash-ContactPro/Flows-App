import mongoose from 'mongoose';
import logger from '../utils/logger.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/sessiondb';

export async function connectToDatabase() {
    try {
        
        if (mongoose.connection.readyState === 1) {
            logger.info('Database already connected');
            return mongoose.connection;
        }

        await mongoose.connect(MONGO_URI, {
            autoIndex: true,
        });

        logger.info('Database connected', {
            dbName: mongoose.connection.name,
            host: mongoose.connection.host,
        });

        mongoose.connection.on('error', (error) => {
            logger.error('Database error', { error: error.message });
        });

        mongoose.connection.on('reconnected', () => {
            logger.info('Database reconnected');
        });

        mongoose.connection.on('disconnected', () => {
            logger.info('Database disconnected');
        });

        mongoose.connection.on('close', () => {
            logger.info('Database connection closed');
        });

        return mongoose.connection;
    } catch (error) {
        logger.error('Database connection failed', { error: error.message });
        throw error;
    }
}

export async function closeDatabase() {
    try {
        await mongoose.connection.close();
    } catch (error) {
        logger.error('Error closing database', { error });
    }
}