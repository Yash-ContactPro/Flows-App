"use strict";

const Redis = require("ioredis");

let redisClient; // Singleton main client
let shutdownRegistered = false;

/**
 * Graceful shutdown registration
 */
function registerShutdown(client) {
    if (shutdownRegistered) return;
    shutdownRegistered = true;

    const graceful = async () => {
        console.log("[Redis] Gracefully closing Redis connection...");
        try { await client.quit(); } catch (_) { }
        process.exit(0);
    };

    process.on("SIGINT", graceful);
    process.on("SIGTERM", graceful);
}

/**
 * Get or create the main Redis client (singleton)
 */
function getRedisClient() {
    if (redisClient) return redisClient;

    const config = {
        host: process.env.REDIS_HOST || "redis",
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        enableOfflineQueue: true,
        connectTimeout: 10000,
        retryStrategy(times) {
            const delay = Math.min(times * 50, 2000);
            console.log(`[Redis] Retry attempt ${times}, waiting ${delay}ms`);
            return delay;
        },
        reconnectOnError(err) {
            if (err.message.includes("READONLY")) {
                console.log("[Redis] Reconnecting due to READONLY error");
                return true;
            }
            return false;
        },
        keepAlive: 30000,
        commandTimeout: 5000,
        lazyConnect: false
    };

    redisClient = new Redis(config);

    // Register graceful shutdown once
    registerShutdown(redisClient);

    // Connection events
    redisClient.on("connect", () => console.log("[Redis] Connecting to Redis server..."));
    redisClient.on("ready", () => console.log("[Redis] Redis client is ready"));
    redisClient.on("error", (err) => console.error("[Redis] Redis error:", err.message));
    redisClient.on("close", () => console.log("[Redis] Redis connection closed"));
    redisClient.on("end", () => console.log("[Redis] Redis connection ended"));
    redisClient.on("reconnecting", (delay) => console.log(`[Redis] Reconnecting in ${delay}ms`));

    return redisClient;
}

/**
 * Create a new Redis client instance (for pub/sub)
 */
function createRedisClient() {
    const config = {
        host: process.env.REDIS_HOST || "redis",
        port: parseInt(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        retryStrategy(times) {
            return Math.min(times * 50, 2000);
        },
        lazyConnect: true
    };

    const client = new Redis(config);

    // Subscriber events
    client.on("ready", () => console.log("[Redis Subscriber] Ready"));
    client.on("error", (err) => console.error("[Redis Subscriber] Error:", err.message));
    client.on("close", () => console.log("[Redis Subscriber] Connection closed"));
    client.on("end", () => console.log("[Redis Subscriber] Connection ended"));
    client.on("reconnecting", (delay) => console.log(`[Redis Subscriber] Reconnecting in ${delay}ms`));

    return client;
}

/**
 * Get Redis Cluster client
 */
function getRedisCluster() {
    if (!process.env.REDIS_CLUSTER_NODES) {
        throw new Error("REDIS_CLUSTER_NODES environment variable is required for cluster mode");
    }

    const nodes = process.env.REDIS_CLUSTER_NODES.split(",").map((node) => {
        const [host, port] = node.split(":");
        return { host, port: parseInt(port) };
    });

    return new Redis.Cluster(nodes, {
        redisOptions: {
            password: process.env.REDIS_PASSWORD || undefined,
            maxRetriesPerRequest: 3
        },
        clusterRetryStrategy(times) {
            return Math.min(times * 50, 2000);
        },
        enableReadyCheck: true,
        scaleReads: "slave"
    });
}

/**
 * Redis health check
 */
async function checkRedisHealth() {
    try {
        const client = getRedisClient();
        await client.ping();
        return { status: "healthy", message: "Redis is responsive" };
    } catch (err) {
        return { status: "unhealthy", message: err.message };
    }
}

/**
 * Redis connection stats
 */
function getRedisStats() {
    if (!redisClient) return { connected: false };

    return {
        connected: redisClient.status === "ready",
        status: redisClient.status,
        host: redisClient.options.host,
        port: redisClient.options.port,
        uptime: process.uptime()
    };
}

module.exports = {
    getRedisClient,
    createRedisClient,
    getRedisCluster,
    checkRedisHealth,
    getRedisStats
};
