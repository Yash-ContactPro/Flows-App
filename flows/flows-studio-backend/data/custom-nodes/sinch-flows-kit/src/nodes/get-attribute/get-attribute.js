const { getRedisClient } = require('../../session/redis-client');
module.exports = function (RED) {

    class GetAttribute {

        constructor(config) {
            RED.nodes.createNode(this, config);

            this.attributeKey = config.attributeKey;

            this.on("input", this.handleInput.bind(this));
        }

        async handleInput(msg, send, done) {
            try {
                if (!this.attributeKey) {
                    throw new Error("Attribute key not configured");
                }

                // 1Check in msg root
                if (Object.prototype.hasOwnProperty.call(msg, this.attributeKey)) {
                    msg.payload = msg[this.attributeKey];
                    send(msg);
                    return done();
                }

                const { lastResponse } = msg;

                if (!lastResponse) {
                    throw new Error("Last response not available");
                }

                // Check in Redis session
                const redis = getRedisClient();

                if (!redis) {
                    throw new Error("Redis client not available");
                }

                const conversationId = lastResponse.message?.conversationId;
                const projectId = lastResponse.projectId;

                if (!conversationId || !projectId) {
                    throw new Error("conversationId or projectId missing in msg");
                }

                const sessionKey = `session:${projectId}:conversation:${conversationId}`;

                // Using RedisJSON root-level lookup
                const result = await redis.call(
                    "JSON.GET",
                    sessionKey,
                    `$.${this.attributeKey}`
                );

                if (result) {
                    const parsed = JSON.parse(result);

                    // RedisJSON returns array for path queries
                    const value = Array.isArray(parsed) ? parsed[0] : parsed;

                    msg.payload = value;
                    send(msg);
                } else {
                    this.warn(`Attribute '${this.attributeKey}' not found in session`);
                }

                done();

            } catch (err) {
                this.error(`GetAttribute error: ${err.message}`, msg);
                done(err);
            }
        }
    }

    RED.nodes.registerType("sinch-get-attribute", GetAttribute);
};
