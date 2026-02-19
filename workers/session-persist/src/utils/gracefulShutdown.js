import logger from './logger.js';

class GracefulShutdown {
    constructor() {
        this.isShuttingDown = false;
        this.shutdownCallbacks = [];
    }

    register(callback) {
        this.shutdownCallbacks.push(callback);
    }

    async shutdown(signal) {
        if (this.isShuttingDown) return;

        this.isShuttingDown = true;
        logger.info(`${signal} received, starting graceful shutdown...`);

        for (const callback of this.shutdownCallbacks) {
            try {
                await callback();
            } catch (error) {
                logger.error('Error during shutdown', { error });
            }
        }

        logger.info('Graceful shutdown completed');
        process.exit(0);
    }

    setupSignalHandlers() {
        process.on('SIGTERM', () => this.shutdown('SIGTERM'));
        process.on('SIGINT', () => this.shutdown('SIGINT'));
    }

    getStatus() {
        return this.isShuttingDown;
    }
}

export default new GracefulShutdown();