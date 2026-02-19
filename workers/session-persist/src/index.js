import { getRedisClient, closeRedisClient } from './config/redis.js';
import { connectToDatabase, closeDatabase } from './config/db.js';
import logger from './utils/logger.js';
import gracefulShutdown from './utils/gracefulShutdown.js';
import SessionService from './services/sessionService.js';
import MessageProcessor from './workers/MessageProcessor.js';
import StreamConsumer from './workers/StreamConsumer.js';
import { STREAM_CONFIG } from './constants/index.js';

async function main() {
    try {
        logger.info('Starting session persist worker', {
            workerId: process.pid,
            nodeVersion: process.version,
        });

        // Initialize connections
        const redisClient = await getRedisClient();
        const db = await connectToDatabase();

        // Initialize services
        const sessionService = new SessionService(db);

        // Initialize processor and consumer
        const messageProcessor = new MessageProcessor(sessionService, redisClient);

        const consumerName = `${STREAM_CONFIG.CONSUMER_PREFIX}-${process.pid}`;
        const streamConsumer = new StreamConsumer(
            redisClient,
            messageProcessor,
            consumerName
        );

        // Setup graceful shutdown
        gracefulShutdown.register(async () => {
            await closeRedisClient();
        });

        gracefulShutdown.register(async () => {
            await closeDatabase();
        });

        gracefulShutdown.setupSignalHandlers();

        // Start consuming
        await streamConsumer.start();

    } catch (error) {
        logger.error('Fatal error', { error });
        process.exit(1);
    }
}

main();
