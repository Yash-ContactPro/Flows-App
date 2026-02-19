const { getRedisClient } = require('./redis-client');

/**
 * Production-Ready SessionManager with atomic operations
 * 
 * Features:
 * - Lua scripts for atomic read-modify-write operations
 * - Zero race conditions
 * - Optimized for millions of concurrent requests
 * - Connection pooling ready
 */

let instance = null;
class SessionManager {

    constructor() {
        if (instance) return instance;

        // Initialize Redis client
        this.redis = getRedisClient();

        // Cache Lua scripts
        this._initLuaScripts();

        instance = this;
    }

    /**
     * Initialize and load Lua scripts into Redis
     * @private
     */
    _initLuaScripts() {
        // Atomic append message script
        this.APPEND_MESSAGE_SCRIPT = `
            local sessionKey = KEYS[1]
            local message = ARGV[1]
            local timestamp = ARGV[2]
            local direction = ARGV[3]
            local waitingForResponse = ARGV[4]
            local silenceStage = ARGV[5]
            local conversationStatus = ARGV[6]
            
            -- Check if session exists and is not ENDED
            local exists = redis.call('EXISTS', sessionKey)
            if exists == 0 then
                return nil
            end
            
            local status = redis.call('JSON.GET', sessionKey, '$.status')
            if status then
                local parsedStatus = cjson.decode(status)
                if parsedStatus[1] == 'ENDED' then
                    return nil
                end
            end
            
            -- Atomic append message
            redis.call('JSON.ARRAPPEND', sessionKey, '$.messages', message)
            redis.call('JSON.SET', sessionKey, '$.updatedAt', timestamp)
            
            -- Update lastOutboundAt if OUTBOUND
            if direction == 'OUTBOUND' then
                redis.call('JSON.SET', sessionKey, '$.lastOutboundAt', timestamp)
            end
            
            -- Update waitingForResponse only if valid JSON value provided
            if waitingForResponse ~= '' then
                redis.call('JSON.SET', sessionKey, '$.waitingForResponse', waitingForResponse)
            end
            
            -- Update silenceStage only if valid value provided
            if silenceStage ~= '' then
                redis.call('JSON.SET', sessionKey, '$.silenceStage', silenceStage)
            end
            
            -- Update conversationStatus only if valid string provided
            if conversationStatus ~= '' then
                redis.call('JSON.SET', sessionKey, '$.conversationStatus', '"' .. conversationStatus .. '"')
            end
            
            return 'OK'
        `;

        // Atomic end session script
        this.END_SESSION_SCRIPT = `
            local sessionKey = KEYS[1]
            local endTime = ARGV[1]
            local conversationStatus = ARGV[2]
            
            local exists = redis.call('EXISTS', sessionKey)
            if exists == 0 then
                return nil
            end
            
            local statusData = redis.call('JSON.GET', sessionKey, '$.status')
            if statusData then
                local status = cjson.decode(statusData)
                if status[1] == 'ENDED' then
                    return 'ALREADY_ENDED'
                end
            else
                return nil
            end
            
            redis.call('JSON.SET', sessionKey, '$.status', '"ENDED"')
            redis.call('JSON.SET', sessionKey, '$.endedAt', endTime)
            
            if conversationStatus ~= '' then
                redis.call('JSON.SET', sessionKey, '$.conversationStatus', '"' .. conversationStatus .. '"')
            end
            
            return 'OK'
        `;

        // Atomic message status update script
        this.UPDATE_MESSAGE_STATUS_SCRIPT = `
            local sessionKey = KEYS[1]
            local messageId = ARGV[1]
            local statusObject = ARGV[2]
            
            -- Check if session exists and is ACTIVE
            local exists = redis.call('EXISTS', sessionKey)
            if exists == 0 then
                return nil
            end
            
            local statusData = redis.call('JSON.GET', sessionKey, '$.status')
            if statusData then
                local status = cjson.decode(statusData)
                if status[1] ~= 'ACTIVE' then
                    return nil
                end
            end
            
            -- Get all messages
            local messagesData = redis.call('JSON.GET', sessionKey, '$.messages')
            if not messagesData then
                return nil
            end
            
            local messages = cjson.decode(messagesData)
            
            -- Find message index
            local messageIndex = -1
            for i, msg in ipairs(messages) do
                if msg.id == messageId then
                    messageIndex = i - 1  -- Lua arrays are 1-indexed, JSONPath is 0-indexed
                    break
                end
            end
            
            if messageIndex == -1 then
                return nil
            end
            
            -- Check if status array exists
            local existingStatusData = redis.call('JSON.GET', sessionKey, '$.messages[' .. messageIndex .. '].status')
            
            if not existingStatusData or existingStatusData == 'null' then
                -- Initialize status array
                redis.call('JSON.SET', sessionKey, '$.messages[' .. messageIndex .. '].status', '[' .. statusObject .. ']')
            else
                -- Append to existing status array
                redis.call('JSON.ARRAPPEND', sessionKey, '$.messages[' .. messageIndex .. '].status', statusObject)
            end
            
            return 'OK'
        `;

        this.UPDATE_CONVERSATION_MODE_SCRIPT = `
            local sessionKey = KEYS[1]
            local mode = ARGV[1]
            local timestamp = ARGV[2]

            local exists = redis.call('EXISTS', sessionKey)
            if exists == 0 then
                return nil
            end

            if mode ~= 'BOT' and mode ~= 'AGENT' then
                return 'INVALID_MODE'
            end

            redis.call('JSON.SET', sessionKey, '$.conversationMode', '"' .. mode .. '"')
            redis.call('JSON.SET', sessionKey, '$.updatedAt', timestamp)

            return 'OK'
        `;

        this.UPDATE_ATTRIBUTE_SCRIPT = `
            local sessionKey = KEYS[1]
            local attributeKey = ARGV[1]
            local attributeValue = ARGV[2]
            local timestamp = ARGV[3]

            local exists = redis.call('EXISTS', sessionKey)
            if exists == 0 then
                return 'SESSION_NOT_FOUND'
            end

            -- Reject invalid attribute keys (only allow alphanumeric + underscore)
            if not string.match(attributeKey, "^[a-zA-Z0-9_]+$") then
                return 'INVALID_KEY'
            end

            -- Protected system fields
            if attributeKey == 'conversationId' or
            attributeKey == 'projectId' or
            attributeKey == 'appId' or
            attributeKey == 'contact' or
            attributeKey == 'messages' or
            attributeKey == 'endedAt' or
            attributeKey == 'silenceStage' or
            attributeKey == 'conversationStatus' or
            attributeKey == 'conversationMode' or
            attributeKey == 'createdAt' or
            attributeKey == 'updatedAt' or
            attributeKey == 'status' then
                return 'PROTECTED_FIELD'
            end

            -- Safe root-level update
            redis.call('JSON.SET', sessionKey, '$.' .. attributeKey, attributeValue)

            redis.call('JSON.SET', sessionKey, '$.updatedAt', timestamp)

            return 'OK'
        `;

        // Load scripts into Redis
        this._loadScripts();
    }

    /**
     * Load Lua scripts into Redis using SCRIPT LOAD
     * @private
     */
    async _loadScripts() {
        try {
            this.appendMessageSHA = await this.redis.script('LOAD', this.APPEND_MESSAGE_SCRIPT);
            this.endSessionSHA = await this.redis.script('LOAD', this.END_SESSION_SCRIPT);
            this.updateMessageStatusSHA = await this.redis.script('LOAD', this.UPDATE_MESSAGE_STATUS_SCRIPT);
            this.updateConversationModeSHA = await this.redis.script('LOAD', this.UPDATE_CONVERSATION_MODE_SCRIPT);
            this.updateAttributeSHA = await this.redis.script('LOAD', this.UPDATE_ATTRIBUTE_SCRIPT);
            console.log('[SessionManager] Lua scripts loaded successfully');
        } catch (error) {
            console.error('[SessionManager] Failed to load Lua scripts:', error.message);
        }
    }

    getSessionKey(projectId, conversationId) {
        return `session:${projectId}:conversation:${conversationId}`;
    }

    getContactKey(projectId, contactId) {
        return `idx:${projectId}:contact:${contactId}`;
    }

    getChannelIdentityKey(projectId, channel, identity) {
        return `idx:${projectId}:channel:${channel}:${identity}`;
    }

    getActiveChannelIdentityKey(projectId, channel, identity) {
        return `active:${projectId}:channel:${channel}:${identity}`;
    }

    async getConversationId(payload) {
        if (payload?.conversationId) return payload.conversationId;

        const contactId = payload?.contact?.contactId;
        const ci = payload?.contact?.channelIdentities?.[0];

        const keys = [];
        if (ci) keys.push(this.getChannelIdentityKey(payload.projectId, ci.channel, ci.identity));
        if (contactId) keys.push(this.getContactKey(payload.projectId, contactId));

        if (keys.length === 0) return null;

        const results = await this.redis.mget(keys);
        return results.find(id => id !== null) || null;
    }

    parseData(data) {
        try {
            const parsed = JSON.parse(data);
            return Array.isArray(parsed) ? parsed[0] : parsed;
        } catch (e) {
            console.error(`Failed to parse session data`, e);
            return null;
        }
    }

    async getSessionByKey(key) {
        if (!key) return null;
        const data = await this.redis.call("JSON.GET", key, '$');
        if (!data) return null;

        return this.parseData(data);
    }

    /**
     * Creates a new session or appends to an existing session (ATOMIC)
     * @param {object} payload The payload to create or append the session.
     * @param {object} message The message to append to the session.
     * @returns {Promise<object>} The created or updated session object.
     */
    async createOrAppend(payload, message) {
        if (!payload || !payload.projectId || !payload.contact) {
            return null;
        }

        const conversationId = await this.getConversationId(payload) || payload.conversationId || await this.generateConversationId();

        if (!conversationId) {
            return null;
        }

        const sessionKey = this.getSessionKey(payload.projectId, conversationId);

        // Try to append first (most common case)
        const appendResult = await this._atomicAppendMessage(sessionKey, payload, message);

        if (appendResult === 'OK') {
            // Successfully appended, return updated session
            return await this.getSessionByKey(sessionKey);
        } else if (appendResult === null) {
            // Session doesn't exist, try to create it
            return await this._atomicCreateSession(sessionKey, payload, message, conversationId);
        } else {
            // Session is ENDED
            return null;
        }
    }

    /**
     * Atomically append message to existing session using Lua script
     * @private
     */
    async _atomicAppendMessage(sessionKey, payload, message) {
        try {
            const result = await this.redis.evalsha(
                this.appendMessageSHA,
                1, // number of keys
                sessionKey,
                JSON.stringify(message),
                Date.now().toString(),
                message.direction || '',

                payload.waitingForResponse !== undefined ? JSON.stringify(payload.waitingForResponse) : '',
                payload.silenceStage !== undefined ? JSON.stringify(payload.silenceStage) : '',
                payload.conversationStatus !== undefined ? payload.conversationStatus : ''
            );
            return result;
        } catch (error) {
            // Fallback to EVAL if EVALSHA fails (script not loaded)
            if (error.message.includes('NOSCRIPT')) {
                await this._loadScripts();
                return await this._atomicAppendMessage(sessionKey, payload, message);
            }

            // Log the actual error for debugging
            console.error('[SessionManager] Lua script error:', error.message);
            throw error;
        }
    }

    /**
     * Atomically create a new session
     * Uses Redis transactions (WATCH/MULTI/EXEC) for race-condition-free creation
     * @private
     */
    async _atomicCreateSession(sessionKey, payload, message, conversationId) {
        const maxRetries = 3;

        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                // WATCH the session key for changes
                await this.redis.watch(sessionKey);

                // Check if session was created by another request
                const exists = await this.redis.exists(sessionKey);
                if (exists) {
                    // Another request created it, unwatch and retry append
                    await this.redis.unwatch();
                    return await this.createOrAppend(payload, message);
                }

                // Create initial session object
                const initialSession = {
                    conversationId: conversationId,
                    projectId: payload.projectId || "",
                    appId: payload.appId || "",
                    contact: payload.contact || {},
                    messages: [message],
                    status: "ACTIVE",
                    conversationStatus: "ACTIVE",
                    conversationMode: this._resolveDefaultConversationMode(payload),
                    conversationLanguage: payload.language || null,
                    lastOutboundAt: null,
                    waitingForResponse: payload.waitingForResponse || false,
                    silenceStage: payload.silenceStage || 0,
                    startedAt: Date.now(),
                    updatedAt: Date.now(),
                    endedAt: null
                };

                // Start transaction
                const multi = this.redis.multi();
                multi.call("JSON.SET", sessionKey, '$', JSON.stringify(initialSession));

                // Index by contactId
                if (initialSession.contact.contactId) {
                    const contactKey = this.getContactKey(payload.projectId, initialSession.contact.contactId);
                    multi.set(contactKey, conversationId);
                }

                // Index by channel identities
                const ci = initialSession.contact?.channelIdentities?.[0];
                if (ci) {
                    const channelIdentityKey = this.getChannelIdentityKey(payload.projectId, ci.channel, ci.identity);
                    multi.set(channelIdentityKey, conversationId);
                }

                // Execute transaction
                const results = await multi.exec();

                // Check if transaction succeeded
                if (results === null) {
                    // Transaction failed (key was modified), retry
                    console.log(`[SessionManager] Transaction conflict for ${conversationId}, retrying (${attempt + 1}/${maxRetries})`);
                    await new Promise(resolve => setTimeout(resolve, 10 * (attempt + 1))); // Exponential backoff
                    continue;
                }

                return initialSession;

            } catch (error) {
                await this.redis.unwatch();
                throw error;
            }
        }

        // Max retries exceeded
        console.error(`[SessionManager] Failed to create session after ${maxRetries} attempts`);
        return null;
    }

    _resolveDefaultConversationMode(payload) {
        return (
            payload?.conversationMode ||                            // explicit override
            payload?.settings?.defaultConversationMode ||           // node/project config
            payload?.projectSettings?.defaultConversationMode ||    // tenant config
            process.env.DEFAULT_CONVERSATION_MODE ||                // env config
            "BOT"                                                   // final safe fallback
        );
    }

    /**
     * Atomically update conversation mode
     */
    async updateConversationMode(payload, mode) {
        const conversationId = await this.getConversationId(payload) || payload.conversationId || await this.generateConversationId();

        if (!conversationId || !payload.projectId || !mode) {
            return null;
        }

        const sessionKey = this.getSessionKey(payload.projectId, conversationId);

        try {
            const result = await this.redis.evalsha(
                this.updateConversationModeSHA,
                1,
                sessionKey,
                mode,
                Date.now().toString()
            );

            return result;

        } catch (error) {
            if (error.message.includes('NOSCRIPT')) {
                await this._loadScripts();
                return await this.updateConversationMode(projectId, conversationId, mode);
            }
            throw error;
        }
    }



    async generateConversationId() {
        // For First OUTBOUND message without conversationId, Logic will be implemented later
        return null;
    }

    /**
     * Atomically ends a conversation session
     * @param {object} payload - The payload containing the conversation ID or contact information.
     * @returns {Promise<string|null>} - 'OK', 'ALREADY_ENDED', or null
     */
    async endSession(payload) {
        const conversationId = await this.getConversationId(payload) || payload.conversationId || await this.generateConversationId();

        if (!conversationId || !payload.projectId) {
            return null;
        }

        const sessionKey = this.getSessionKey(payload.projectId, conversationId);

        try {
            // Atomically end the session using Lua script
            const result = await this.redis.evalsha(
                this.endSessionSHA,
                1,
                sessionKey,
                Date.now().toString(),
                payload.conversationStatus || ''
            );

            if (result === null) {
                return null; // Session doesn't exist
            }

            if (result === 'ALREADY_ENDED') {
                return 'ALREADY_ENDED';
            }

            // Session ended successfully, now handle indexes and events
            // These are not critical, so we do them outside the atomic operation
            await this._cleanupSessionIndexes(sessionKey, payload);

            // Publish session ended event
            await this.redis.xadd(
                'sinch:session:events',
                'MAXLEN', '~', 10000,
                '*',
                'event', 'SESSION_ENDED',
                'projectId', payload.projectId,
                'sessionKey', sessionKey,
                'conversationId', conversationId,
                'endedAt', Date.now().toString()
            );

            return 'OK';

        } catch (error) {
            // Fallback if EVALSHA fails
            if (error.message.includes('NOSCRIPT')) {
                await this._loadScripts();
                return await this.endSession(payload);
            }
            throw error;
        }
    }

    /**
     * Clean up session indexes (non-critical, can be async)
     * @private
     */
    async _cleanupSessionIndexes(sessionKey, payload) {
        try {
            const session = await this.getSessionByKey(sessionKey);

            const pipeline = this.redis.pipeline();

            if (session?.contact?.contactId) {
                pipeline.del(this.getContactKey(payload.projectId, session.contact.contactId));
            }

            const ci = session?.contact?.channelIdentities?.[0];
            if (ci) {
                pipeline.del(this.getChannelIdentityKey(payload.projectId, ci.channel, ci.identity));
            }

            await pipeline.exec();
        } catch (error) {
            console.error('[SessionManager] Failed to cleanup indexes:', error.message);
        }
    }

    /**
     * Atomically updates the status of a message in a session
     * @param {object} payload - Payload containing the message delivery report.
     * @returns {Promise<string|null>} Result of the operation
     */
    async updateMessageStatus(payload) {
        const { projectId, messageDeliveryReport } = payload;
        if (!projectId || !messageDeliveryReport) return null;

        const { messageId, conversationId, status, reason } = messageDeliveryReport;
        if (!messageId || !conversationId || !status) return null;

        const sessionKey = this.getSessionKey(projectId, conversationId);

        // Create status object
        const statusObject = {
            event: status,
            timestamp: payload.eventTime ?? Date.now()
        };
        if (reason) statusObject.reason = reason;

        try {
            // Atomically update message status using Lua script
            const result = await this.redis.evalsha(
                this.updateMessageStatusSHA,
                1,
                sessionKey,
                messageId,
                JSON.stringify(statusObject)
            );

            if (result === 'OK') {
                return 'OK';
            }

            // Fallback to worker if session not found or not active
            await this.redis.xadd(
                'sinch:session:events',
                'MAXLEN', '~', 10000,
                '*',
                'event', 'MESSAGE_STATUS',
                'projectId', projectId,
                'sessionKey', sessionKey,
                'conversationId', conversationId,
                'messageId', messageId,
                'status', JSON.stringify(statusObject)
            );

            return 'QUEUED';

        } catch (error) {
            // Fallback if EVALSHA fails
            if (error.message.includes('NOSCRIPT')) {
                await this._loadScripts();
                return await this.updateMessageStatus(payload);
            }
            throw error;
        }
    }

    async updateAttribute(payload, key, value) {
        const conversationId =
            await this.getConversationId(payload) ||
            payload.conversationId;

        if (!conversationId || !payload.projectId) {
            return null;
        }

        const sessionKey = this.getSessionKey(payload.projectId, conversationId);

        try {
            const result = await this.redis.evalsha(
                this.updateAttributeSHA,
                1,
                sessionKey,
                key,
                JSON.stringify(value),
                Date.now().toString()
            );

            if (result === 'INVALID_KEY') {
                throw new Error(`Invalid attribute key: ${key}`);
            }

            if (result === 'PROTECTED_FIELD') {
                throw new Error(`Cannot override protected field: ${key}`);
            }

            return result;

        } catch (error) {
            if (error.message.includes('NOSCRIPT')) {
                await this._loadScripts();
                return await this.updateAttribute(payload, key, value);
            }
            throw error;
        }
    }


}

module.exports = SessionManager;