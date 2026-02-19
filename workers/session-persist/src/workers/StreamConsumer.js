import logger from '../utils/logger.js';
import gracefulShutdown from '../utils/gracefulShutdown.js';
import { STREAM_CONFIG } from '../constants/index.js';

class StreamConsumer {
    constructor(redisClient, messageProcessor, consumerName) {
        this.redisClient = redisClient;
        this.messageProcessor = messageProcessor;
        this.consumerName = consumerName;
    }

    /**
     * Initialize consumer group
     */
    async initializeConsumerGroup() {
        try {
            await this.redisClient.xGroupCreate(
                STREAM_CONFIG.STREAM_NAME,
                STREAM_CONFIG.GROUP_NAME,
                '0-0', // Start from beginning (use '$' for only new messages)
                {
                    MKSTREAM: true
                }
            );
            logger.info('Consumer group created from beginning', {
                group: STREAM_CONFIG.GROUP_NAME,
            });
        } catch (error) {
            if (error.message.includes('BUSYGROUP')) {
                logger.info('Consumer group already exists');

                // Optional: Reset to read from beginning
                try {
                    await this.redisClient.xGroupSetId(
                        STREAM_CONFIG.STREAM_NAME,
                        STREAM_CONFIG.GROUP_NAME,
                        '0-0'
                    );
                    logger.info('Consumer group reset to read from beginning');
                } catch (e) {
                    logger.debug('Could not reset consumer group', { error: e.message });
                }
            } else {
                throw error;
            }
        }
    }

    /**
     * Claim messages that have been pending for too long
     */
    async claimPendingMessages() {
        try {
            const claimed = await this.redisClient.xAutoClaim(
                STREAM_CONFIG.STREAM_NAME,
                STREAM_CONFIG.GROUP_NAME,
                this.consumerName,
                STREAM_CONFIG.RETRY_DELAY_MS,
                '0-0',
                {
                    COUNT: STREAM_CONFIG.BATCH_SIZE
                }
            );

            if (claimed && claimed.messages && claimed.messages.length > 0) {
                logger.info('Claimed pending messages', {
                    count: claimed.messages.length
                });
                return claimed.messages;
            }

            return null;
        } catch (error) {
            logger.error('Error claiming pending messages', { error });
            return null;
        }
    }

    /**
     * Read new messages from stream
     */
    async readNewMessages() {
        try {
            const messages = await this.redisClient.xReadGroup(
                STREAM_CONFIG.GROUP_NAME,
                this.consumerName,
                {
                    key: STREAM_CONFIG.STREAM_NAME,
                    id: '>' // Only new messages
                },
                {
                    COUNT: STREAM_CONFIG.BATCH_SIZE,
                    BLOCK: STREAM_CONFIG.BLOCK_MS
                }
            );

            if (!messages || messages.length === 0) {
                return null;
            }

            // messages format: [{ name: 'stream-name', messages: [...] }]
            return messages[0].messages;
        } catch (error) {
            logger.error('Error reading messages', { error });
            throw error;
        }
    }

    /**
     * Get stream and consumer info for debugging
     */
    async logStreamInfo() {
        try {
            const streamInfo = await this.redisClient.xInfoStream(STREAM_CONFIG.STREAM_NAME);
            const groups = await this.redisClient.xInfoGroups(STREAM_CONFIG.STREAM_NAME);

            logger.info('Stream info', {
                length: streamInfo.length,
                firstEntry: streamInfo.firstEntry,
                lastEntry: streamInfo.lastEntry,
                groups: groups.map(g => ({
                    name: g.name,
                    consumers: g.consumers,
                    pending: g.pending,
                    lastDeliveredId: g.lastDeliveredId
                }))
            });
        } catch (error) {
            logger.error('Error getting stream info', { error });
        }
    }

    /**
     * Start consuming messages
     */
    async start() {
        await this.initializeConsumerGroup();
        await this.logStreamInfo();

        logger.info('Consumer started', {
            consumer: this.consumerName,
            stream: STREAM_CONFIG.STREAM_NAME,
        });

        let iteration = 0;
        while (!gracefulShutdown.getStatus()) {
            iteration++;

            try {
                // First, try to claim pending messages (retries)
                const pendingMessages = await this.claimPendingMessages();
                if (pendingMessages && pendingMessages.length > 0) {
                    logger.debug('Processing claimed messages', { count: pendingMessages.length });
                    await this.messageProcessor.processBatch(pendingMessages);
                    continue;
                }

                // Then read new messages
                const newMessages = await this.readNewMessages();
                if (newMessages && newMessages.length > 0) {
                    logger.debug('Processing new messages', {
                        count: newMessages.length,
                        iteration
                    });
                    await this.messageProcessor.processBatch(newMessages);
                } else {
                    logger.debug('No messages (timeout)', { iteration });
                }

            } catch (error) {
                logger.error('Error in consumer loop', { error, iteration });
                await new Promise((resolve) => setTimeout(resolve, 1000));
            }
        }

        logger.info('Consumer stopped', { consumer: this.consumerName });
    }
}

export default StreamConsumer;