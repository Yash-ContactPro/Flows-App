import winston from 'winston';

// Custom format to properly serialize errors
const errorFormat = winston.format((info) => {
    if (info.error instanceof Error) {
        info.error = {
            message: info.error.message,
            stack: info.error.stack,
            name: info.error.name,
            ...info.error, // Include any custom properties
        };
    }
    return info;
});

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        errorFormat(),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    defaultMeta: {
        service: 'session-persist-worker',
        workerId: process.pid
    },
    transports: [
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.printf(({ timestamp, level, message, error, ...meta }) => {
                    let log = `${timestamp} [${level}]: ${message}`;

                    // Add error details if present
                    if (error) {
                        log += `\n  Error: ${error.message || JSON.stringify(error)}`;
                        if (error.stack) {
                            log += `\n  Stack: ${error.stack}`;
                        }
                    }

                    // Add other metadata
                    const metaStr = JSON.stringify(meta, null, 2);
                    if (metaStr !== '{}') {
                        log += `\n  ${metaStr}`;
                    }

                    return log;
                })
            ),
        }),
    ],
});

export default logger;