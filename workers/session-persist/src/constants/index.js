export const STREAM_CONFIG = {
    STREAM_NAME: 'sinch:session:events',
    GROUP_NAME: 'session-persist-group',
    CONSUMER_PREFIX: 'worker',
    BATCH_SIZE: 10,
    BLOCK_MS: 5000, // 5 seconds
    MAX_RETRIES: 3,
    RETRY_DELAY_MS: 5000, // 5 seconds between retries
    SESSION_EVENT_TYPE: 'SESSION_ENDED',
    MESSAGE_STATUS_EVENT_TYPE: 'MESSAGE_STATUS'
};