import logger from '../utils/logger.js';
import { STREAM_CONFIG } from '../constants/index.js';

class MessageProcessor {
    constructor(sessionService, redisClient) {
        this.sessionService = sessionService;
        this.redisClient = redisClient;
    }

    /**
     * Parse Redis stream message into object
     * node-redis returns messages as: { id: string, message: { field: value } }
     */
    parseData(data) {
        try {
            const parsed = JSON.parse(data);
            return Array.isArray(parsed) ? parsed[0] : parsed;
        } catch (e) {
            console.error(`Failed to parse data`, e);
            return null;
        }
    }

    /**
     * Get the number of times this message has been delivered
     */
    async getDeliveryCount(messageId) {
        try {
            const pending = await this.redisClient.xPending(
                STREAM_CONFIG.STREAM_NAME,
                STREAM_CONFIG.GROUP_NAME,
                messageId,
                messageId,
                1
            );

            return pending && pending.messages && pending.messages[0]
                ? pending.messages[0].deliveryCount
                : 0;
        } catch (error) {
            logger.error('Error getting delivery count', { messageId, error });
            return 0;
        }
    }

    async handleRetry(messageId) {
        const deliveryCount = await this.getDeliveryCount(messageId);

        // Check retry count
        if (deliveryCount >= STREAM_CONFIG.MAX_RETRIES) {
            logger.error('Message failed after max retries', {
                messageId,
                deliveryCount,
                maxRetries: STREAM_CONFIG.MAX_RETRIES,
            });

            // Acknowledge to remove from pending (no more retries)
            await this.redisClient.xAck(
                STREAM_CONFIG.STREAM_NAME,
                STREAM_CONFIG.GROUP_NAME,
                messageId
            );

            // Optionally: DLQ implementation goes here
            // await this.moveToDeadLetter(messageId, eventData, error);

            return { success: false, exhausted: true, messageId };
        }

        logger.warn('Message will be retried', {
            messageId,
            deliveryCount,
            maxRetries: STREAM_CONFIG.MAX_RETRIES,
            retryAfter: STREAM_CONFIG.RETRY_DELAY_MS,
        });

        // Don't acknowledge - let it be retried
        return { success: false, willRetry: true, messageId };
    }

    /**
     * Delete Redis key and acknowledge stream message
     */
    async cleanupRedisData(messageId, redisKey) {
        try {
            // Delete the Redis key (if it exists)
            if (redisKey) {
                const deleted = await this.redisClient.del(redisKey);
                logger.debug('Redis key deleted', { redisKey, deleted });
            }

            // Acknowledge message
            await this.redisClient.xAck(
                STREAM_CONFIG.STREAM_NAME,
                STREAM_CONFIG.GROUP_NAME,
                messageId
            );

            // Delete from stream
            await this.redisClient.xDel(STREAM_CONFIG.STREAM_NAME, messageId);

            logger.info('Redis data cleaned up', { messageId, redisKey });
        } catch (error) {
            logger.error('Error cleaning up Redis data', { messageId, redisKey, error });
            throw error;
        }
    }

    async processSessionEvent(messageId, eventData) {
        const redisKey = eventData.sessionKey;
        if (!redisKey) {
            logger.warn('Session key not found, processing message without DB write', { messageId });
        }
        // Get session data from Redis
        const sessionData = await this.redisClient.json.get(redisKey, { path: '$' });

        const session = Array.isArray(sessionData) ? sessionData[0] : sessionData;

        // Write to database
        if (session) {
            await this.sessionService.persistSession(session);
        } else {
            logger.warn('Session data not found, processing message without DB write', { messageId, redisKey });
        }

        // Delete Redis key and stream event on success
        await this.cleanupRedisData(messageId, redisKey);
    }

    async processMessageStatusEvent(messageId, eventData) {
        const msgId = eventData.messageId;
        const statusObj = this.parseData(eventData.status);
        
        await this.sessionService.updateMessageStatus(msgId, statusObj);

        // Acknowledge and delete Event
        await this.cleanupRedisData(messageId, null);
    }

    /**
     * Process a single message
     */
    async processMessage(streamMessage) {
        const { id: messageId, message: eventData } = streamMessage;
        const eventType = eventData.event;

        try {
            switch (eventType) {
                case STREAM_CONFIG.SESSION_EVENT_TYPE:
                    await this.processSessionEvent(messageId, eventData);
                    break;
                case STREAM_CONFIG.MESSAGE_STATUS_EVENT_TYPE:
                    await this.processMessageStatusEvent(messageId, eventData);
                    break;
                default:
                    logger.warn('Unknown event type', { messageId, eventType });
                    await this.cleanupRedisData(messageId, null);
            }

            return { success: true, messageId };

        } catch (error) {
            logger.error('Error processing message', { messageId, error });

            // Retry processing session events
            if (eventType === STREAM_CONFIG.SESSION_EVENT_TYPE) {
                return await this.handleRetry(messageId);
            }

            // await this.cleanupRedisData(messageId, null);
            return { success: false, ignored: true, messageId };
        }
    }

    /**
     * Process a batch of messages
     */
    async processBatch(messages) {
        const results = [];

        for (const message of messages) {
            const result = await this.processMessage(message);
            results.push(result);
        }

        return results;
    }
}

export default MessageProcessor;