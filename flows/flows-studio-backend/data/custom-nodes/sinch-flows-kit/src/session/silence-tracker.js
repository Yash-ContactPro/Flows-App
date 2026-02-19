"use strict";

const { sendMessage } = require("../apis/conv-api");
const { getToken } = require("../apis/auth");
const { stopConversation } = require("./sinch-conversation-manger");
const { createRedisClient } = require("./redis-client");

/**
 * SilenceTracker v2 (singleton instance)
 * -------------------------------------------------------
 * Redis-only distributed silence handler
 * Uses Redis keyspace notifications and expired timer events to recover expired timers
 * Uses Redis ZSET to monitor and recover expired timers in the background
 * 
 * 
 * Redis Structures:
 * -------------------------------------------------------
 * Hash:   st:state:{cid}
 * String: st:timer:{cid}:{stage}   (TTL-based trigger)
 * ZSET:   st:timers                (monitoring + recovery)
 * String: st:lock:{cid}:{stage}    (distributed lock)
 */

let instance = null;
let shutdownRegistered = false;

class SilenceTracker {
    constructor(config) {
        if (instance) return instance;
        if (!config) throw new Error("SilenceTracker config required");

        this.sessionManager = config.sessionManager;
        this.convApiConfig = config.convApiConfig;
        this.errorHandler = config.errorHandler || console.error;

        this.redis = config.redisClient || this.sessionManager?.redis;
        if (!this.redis) throw new Error("Redis client not provided");

        this._initializing = false;
        this._initialized = false;
        this.subscriber = null;
        this._cleaned = false;

        // Waiting times
        this.WAITING_TIMES = config.waitingTimes || [
            60_000, // stage 0
            30_000  // stage 1
        ];

        this.MESSAGES = config.messages || {
            reminder: "Still waiting for your response...",
            sessionEnd: "Session closed due to inactivity."
        };

        // Redis keys
        this.PREFIX = "st";
        this.STATE = `${this.PREFIX}:state`;
        this.TIMER = `${this.PREFIX}:timer`;
        this.ZSET = `${this.PREFIX}:timers`;
        this.LOCK = `${this.PREFIX}:lock`;

        // Locking settings
        this.LOCK_TTL = 30; // seconds
        this.INSTANCE_ID = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

        this._init();

        // register shutdown ONCE per process
        this._registerProcessShutdown();

        // Singleton instance
        instance = this;
    }

    /**
     * Initializes the SilenceTracker instance.
     * Enables Redis keyspace notifications and subscribes to expired timer events.
     * Recovers any existing silence tracker instances from Redis.
     * If initialization fails, logs an error using the provided errorHandler.
     * @throws {Error} - If initialization fails.
     */
    async _init() {
        if (this._initialized || this._initializing) return;
        this._initializing = true;

        try {

            // Enable Redis keyspace notifications
            try {
                await this.redis.config("SET", "notify-keyspace-events", "Ex");
            } catch (e) {
                this.errorHandler(
                    "[SilenceTracker] Redis CONFIG disabled — enable notify-keyspace-events Ex manually"
                );
            }

            this.subscriber = createRedisClient();

            // prevent EventEmitter leak warnings
            this.subscriber.setMaxListeners(0);

            // Subscribe to expired timer events
            const db = this.redis.options?.db ?? 0;
            await this.subscriber.psubscribe(`__keyevent@${db}__:expired`);

            this.subscriber.on("pmessage", async (_, __, key) => {
                if (key.startsWith(this.TIMER)) {
                    await this._safeHandleExpiration(key);
                }
            });

            await this._recover();

            this._initialized = true;

            // this._log("SilenceTracker v2 initialized");

        } catch (err) {
            this.errorHandler("[SilenceTracker] init failed", err);
            throw err;
        } finally {
            this._initializing = false;
        }
    }

    /**
     * Registers a shutdown handler to be called when the process exits,
     * whether due to a signal, termination, or normal exit.
     * The handler will attempt to shut down the SilenceTracker instance
     * gracefully, but will not block the process from exiting.
     */
    _registerProcessShutdown() {
        if (shutdownRegistered) return;
        shutdownRegistered = true;

        const shutdown = async () => {
            try {
                if (instance) {
                    await instance.cleanup();
                }
            } catch (_) { }
        };

        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);
        // process.on("exit", shutdown);
    }

    // Redis keys definitions
    _stateKey(cid) { return `${this.STATE}:${cid}`; }
    _timerKey(cid, stage) { return `${this.TIMER}:${cid}:${stage}`; }
    _lockKey(cid, stage) { return `${this.LOCK}:${cid}:${stage}`; }

    /**
     * Acquires a distributed lock for the given conversation ID and stage.
     * The lock is valid for LOCK_TTL seconds.
     * If the lock is acquired, returns a unique value that can be used to unlock.
     * If the lock cannot be acquired, returns null.
     * @param {string} cid - Conversation ID
     * @param {number} stage - Stage of the silence tracker (0 or 1)
     * @returns {string|null} - Unique value to unlock or null if lock cannot be acquired
     */
    async _lock(cid, stage) {
        const key = this._lockKey(cid, stage);
        const val = `${this.INSTANCE_ID}:${Date.now()}`;

        const ok = await this.redis.set(key, val, "EX", this.LOCK_TTL, "NX");
        return ok === "OK" ? val : null;
    }

    /**
     * Unlocks a distributed lock for the given conversation ID and stage.
     * The lock must have been previously acquired using `_lock`.
     * If the lock is unlocked, returns the number of deleted keys (1).
     * If the lock cannot be unlocked, returns 0.
     * @param {string} cid - Conversation ID
     * @param {number} stage - Stage of the silence tracker (0 or 1)
     * @param {string} val - Unique value returned by `_lock`
     * @returns {Promise<number>} - Number of deleted keys (1) or 0 if lock cannot be unlocked
     */
    async _unlock(cid, stage, val) {
        const key = this._lockKey(cid, stage);

        const lua = `
			if redis.call("get", KEYS[1]) == ARGV[1] then
				return redis.call("del", KEYS[1])
			else
				return 0
			end
		`;

        try {
            await this.redis.eval(lua, 1, key, val);
        } catch (_) { }
    }

    /**
     * Starts a silence tracker for a conversation.
     * @param {string} conversationId - Unique identifier for the conversation
     * @param {number} [stage=0] - Stage of the silence tracker (0 or 1)
     * @returns {Promise<boolean>} - True if the silence tracker was started, false otherwise
     */
    async start(conversationId, stage = 0) {
        if (!conversationId) return false;
        if (stage >= this.WAITING_TIMES.length) return false;

        await this.cancel(conversationId);

        const wait = this.WAITING_TIMES[stage];
        const exp = Date.now() + wait;

        const stateKey = this._stateKey(conversationId);
        const timerKey = this._timerKey(conversationId, stage);

        const tx = this.redis.multi();

        tx.hset(stateKey, {
            stage: stage.toString(),
            expiresAt: exp.toString(),
            cancelled: "false",
            instance: this.INSTANCE_ID
        });

        tx.expire(stateKey, Math.ceil(wait / 1000) * 3);
        tx.set(timerKey, "1", "PX", wait);
        tx.zadd(this.ZSET, exp, `${conversationId}:${stage}`);

        await tx.exec();

        // this._log(`[${conversationId}] Stage ${stage} armed (${wait}ms)`);
        return true;
    }

    /**
     * Cancels all silence trackers for a conversation.
     * Sets the "cancelled" state for all silence tracker stages.
     * Expires the state after 15 seconds.
     * Removes all timers and removes the conversation from the ZSET.
     * @param {string} conversationId - Unique identifier for the conversation
     * @returns {Promise<void>} - Resolves when all operations are complete
     */
    async cancel(conversationId) {
        if (!conversationId) return;

        const stateKey = this._stateKey(conversationId);

        const tx = this.redis.multi();
        tx.hset(stateKey, "cancelled", "true");
        tx.expire(stateKey, 15);

        for (let i = 0; i < this.WAITING_TIMES.length; i++) {
            tx.del(this._timerKey(conversationId, i));
            tx.zrem(this.ZSET, `${conversationId}:${i}`);
        }

        await tx.exec();
    }

    /**
     * Handles the expiration of a silence tracker timer.
     * Ensures that the lock is acquired, the stage is handled, and the lock is released.
     * If an error occurs during stage handling, logs the error and releases the lock.
     * @param {string} timerKey - The key of the timer to handle, in the format "st:timer:{cid}:{stage}"
     * @private
     */
    async _safeHandleExpiration(timerKey) {
        try {
            const parts = timerKey.split(":");
            if (parts.length !== 4) return;

            const cid = parts[2];
            const stage = Number(parts[3]);

            const lockVal = await this._lock(cid, stage);
            if (!lockVal) return;

            try {
                await this._handleStage(cid, stage);
            } finally {
                await this._unlock(cid, stage, lockVal);
            }

        } catch (err) {
            this.errorHandler("[SilenceTracker] expiration handler error", err);
        }
    }

    /**
     * Handles a silence tracker stage for a conversation.
     * Ensures that the lock is acquired, the stage is handled, and the lock is released.
     * If an error occurs during stage handling, logs the error and releases the lock.
     * @param {string} cid - Conversation ID
     * @param {number} stage - Stage of the silence tracker (0 or 1)
     * @private
     */
    async _handleStage(cid, stage) {
        const state = await this.redis.hgetall(this._stateKey(cid));
        if (!state || !state.stage || state.cancelled === "true") return;

        await this.redis.zrem(this.ZSET, `${cid}:${stage}`);

        if (stage === 0) return this._stage0(cid);
        if (stage === 1) return this._stage1(cid);
    }

    /**
     * Handles the first stage of a silence tracker for a conversation.
     * Retrieves the latest session data for the conversation, gets a Conv API token,
     * sends a reminder message using the Conv API, and starts the next stage.
     * If an error occurs during stage handling, logs the error and releases the lock.
     * @private
     */
    async _stage0(cid) {
        const session = await this._getSession(cid);
        if (!session) return this.cancel(cid);

        const token = await this._getToken();
        if (!token) return this.cancel(cid);

        await sendMessage(this._msgCfg(session, token, {
            text_message: { text: this.MESSAGES.reminder }
        }));

        await this.start(cid, 1);
    }

    /**
     * Handles the second stage of a silence tracker for a conversation.
     * Retrieves the latest session data for the conversation, gets a Conv API token,
     * sends a session end message using the Conv API, ends the session,
     * stops the conversation on the Conv API, and cancels the silence tracker.
     * If an error occurs during stage handling, logs the error and releases the lock.
     * @private
     */
    async _stage1(cid) {
        const session = await this._getSession(cid);
        if (!session) return this.cancel(cid);

        const token = await this._getToken();
        if (!token) return this.cancel(cid);

        await sendMessage(this._msgCfg(session, token, {
            text_message: { text: this.MESSAGES.sessionEnd }
        }));

        // End session
        await this.sessionManager.endSession({
            projectId: session.projectId,
            conversationId: session.conversationId,
            contact: session.contact,
            conversationStatus: "ABANDONED"
        });

        // Stop conversation
        await stopConversation({
            projectId: session.projectId,
            token,
            region: this.convApiConfig.config.region,
            conversationId: session.conversationId
        }).catch(() => { });

        // Cancel silence tracker
        await this.cancel(cid);
    }

    /**
     * Recovers all expired timers in the silence tracker.
     * Goes through all expired timers in the ZSET and calls _safeHandleExpiration for each one.
     * Logs the number of timers recovered at the end.
     * @private
     */
    async _recover() {
        const now = Date.now();
        const expired = await this.redis.zrangebyscore(this.ZSET, 0, now);

        for (const entry of expired) {
            const [cid, stage] = entry.split(":");
            await this._safeHandleExpiration(this._timerKey(cid, stage));
        }

        this._log(`Recovery complete (${expired.length} timers)`);
    }

    /**
     * Retrieves the latest session data for a conversation.
     * @param {string} cid - Conversation ID
     * @returns {Promise<object|null>} The session object, or null if it doesn't exist or isn't active.
     * @private
     */
    async _getSession(cid) {
        const { projectId } = this.convApiConfig.config;
        const key = this.sessionManager.getSessionKey(projectId, cid);
        const s = await this.sessionManager.getSessionByKey(key);
        if (!s || s.status !== "ACTIVE" || !s.waitingForResponse) return null;
        return s;
    }

    /**
     * Retrieves a Conv API token using the key ID and key secret from the configuration.
     * If either the key ID or key secret is missing, returns null.
     * @returns {Promise<string|null>} The Conv API token, or null if it could not be retrieved.
     * @private
     */
    async _getToken() {
        const keyId = this.convApiConfig?.config?.keyId;
        const keySecret = this.convApiConfig?.credentials?.keySecret;
        if (!keyId || !keySecret) return null;
        return getToken(keyId, keySecret);
    }

    /**
     * Creates a message configuration object for sending a message using the Conv API.
     * @param {object} session - Session object containing contact information.
     * @param {string} token - Conv API token.
     * @param {object} message - Message object containing text message.
     * @returns {object} Message configuration object.
     * @private
     */
    _msgCfg(session, token, message) {
        const { config } = this.convApiConfig;
        return {
            projectId: config.projectId,
            token,
            region: config.region,
            appId: config.appId,
            contact: session.contact,
            message
        };
    }

    _log(msg) {
        console.log(`[session-timeout] ${msg}`);
    }


    /**
     * Cleans up the silence tracker by removing all listeners from the subscriber and
     * unsubscribing from the Redis channel. Once cleaned up, the subscriber is set to null.
     * @returns {Promise<void>} A promise that resolves once the cleanup is complete.
     * @private
     */
    async cleanup() {
        if (this._cleaned) return;
        this._cleaned = true;

        try {
            if (this.subscriber) {
                this.subscriber.removeAllListeners();
                await this.subscriber.punsubscribe();
                await this.subscriber.quit();
                this.subscriber = null;
            }
        } catch (_) { }
    }
}

module.exports = SilenceTracker;