import { createClient } from 'redis';
import logger from '../utils/logger.js';

let redisClient = null;

export async function getRedisClient() {
    if (redisClient) return redisClient;

    redisClient = createClient({
        socket: {
            host: process.env.REDIS_HOST || 'redis',
            port: process.env.REDIS_PORT || 6379,
        },
        password: process.env.REDIS_PASSWORD || undefined,
        database: process.env.REDIS_DATABASE || 0,
    });

    redisClient.on('error', (error) => logger.error('Redis Client error', { error: error.message }));
    redisClient.on('connect', () => logger.info('Redis Client connected'));
    redisClient.on('ready', () => logger.info('Redis Client ready'));
    redisClient.on('reconnecting', () => logger.info('Redis Client reconnecting'));
    
    await redisClient.connect();
    return redisClient;
}

export async function closeRedisClient() {
    if (redisClient) {
        await redisClient.quit();
        redisClient = null;
        logger.info('Redis Client closed');
    }
}
