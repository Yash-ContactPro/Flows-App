import logger from '../utils/logger.js';
import { ConversationModel } from '../models/conversation.model.js';
import { MessageModel } from '../models/message.model.js';

class SessionService {
    /**
     * Persist session event to database
     * @param {Object} eventData - Event data from Redis stream
     * @returns {Promise} Result of database operation
     */
    async persistSession(sessionData) {
        const { conversationId, projectId, appId, contact, conversationStatus, messages, startedAt, updatedAt, endedAt } = sessionData;

        if (!conversationId || !projectId || !appId || !contact || !messages) {
            throw new Error('Missing required fields: conversationId, projectId, appId, or contact');
        }

        // Insert conversation
        const conversation = await ConversationModel.findOneAndUpdate(
            { projectId, conversationId },
            {
                projectId,
                conversationId,
                appId,
                contact,
                status: conversationStatus ?? null,
                startedAt: startedAt ? new Date(parseInt(startedAt)) : null,
                updatedAt: updatedAt ? new Date(parseInt(updatedAt)) : null,
                endedAt: endedAt ? new Date(parseInt(endedAt)) : null,
            },
            { upsert: true, new: true }
        );

        // Insert messages
        if (conversation && Array.isArray(messages) && messages.length > 0) {

            const messagesToInsert = messages
                .filter((msg) => {

                    // Validate message
                    if (!msg || !msg.id || !msg.direction || !msg.message) {
                        logger.warn('Discarding message with missing fields', { msg });
                        return false;
                    }

                    return true;
                })
                .map((msg) => ({
                    updateOne: {
                        filter: {
                            conversation: conversation._id,
                            messageId: msg.id
                        },
                        update: {
                            $setOnInsert: {
                                conversation: conversation._id,
                                messageId: msg.id,
                                direction: msg.direction,
                                message: msg.message,
                                timestamp: new Date(msg.timestamp) ?? msg.timestamp,
                                metaData: msg.metaData ?? undefined,
                                status: msg.status ?? undefined
                            }
                        },
                        upsert: true
                    }
                }));

            if (messagesToInsert.length > 0) {
                await MessageModel.bulkWrite(messagesToInsert, { ordered: false });
            }
        }

    }

    async updateMessageStatus(messageId, statusObj) {
        await MessageModel.updateOne(
            { messageId },
            { $push: { status: statusObj } },   // append to existing array
            { upsert: false }                   // do not insert new doc
        );
    }
}

export default SessionService;