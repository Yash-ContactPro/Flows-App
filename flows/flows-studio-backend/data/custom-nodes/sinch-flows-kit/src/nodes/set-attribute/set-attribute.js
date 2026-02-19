const SessionManager = require('../../session/session-manager');

module.exports = function (RED) {
    class SinchSetAttributeNode {
        constructor(config) {
            RED.nodes.createNode(this, config);

            this.config = config;
            this.attributeKey = config.attributeKey;
            this.valueType = config.valueType || 'str';
            this.attributeValue = config.attributeValue;

            // Bind event handlers
            this.on('input', this.handleInput.bind(this));
            this.on('close', this.handleClose.bind(this));
        }

        handleInput(msg, send, done) {
            (async () => {
                try {
                    if (!this.attributeKey) {
                        this.error("Attribute key is not configured", msg);
                        return;
                    }

                    if (!msg.lastResponse) {
                        this.error("Last response is not available", msg);
                        return;
                    }

                    const value = this.resolveValue(msg);

                    this.ensureAttributeStructure(msg);

                    if (value === undefined) {
                        this.warn(`Attribute '${this.attributeKey}' resolved to undefined`);
                        return;
                    }

                    // Update in redis
                    const sessionManager = new SessionManager();
                    const result = await sessionManager.updateAttribute(
                        {
                            projectId: msg.lastResponse.projectId,
                            appId: msg.lastResponse.appId,
                            conversationId: msg.lastResponse.message.conversationId,
                        },
                        this.attributeKey,
                        value
                    )

                    if (result === 'PROTECTED_FIELD'){
                        this.warn(`Cannot override protected field: ${this.attributeKey}`);
                    }

                    if (result === 'INVALID_KEY'){
                        this.warn(`Invalid attribute key: ${this.attributeKey}`);
                    }

                    if (result === 'SESSION_NOT_FOUND'){
                        this.warn(`Session not found: ${this.attributeKey}`);
                    }

                    if (result === 'OK') {
                        msg.attributes[this.attributeKey] = value;
                    }

                    send(msg);
                    if (done) done();

                } catch (err) {
                    this.handleError(err, msg);
                    if (done) done(err);
                }
            })();
        }

        resolveValue(msg) {
            let value;

            switch (this.valueType) {
                case 'str':
                    // Static string value
                    value = this.attributeValue;
                    break;

                case 'msg':
                    // Get value from msg object
                    value = RED.util.getMessageProperty(msg, this.attributeValue);
                    if (value === undefined) {
                        this.warn(`Property msg.${this.attributeValue} not found`);
                    }
                    break;

                case 'flow':
                    // Get value from flow context
                    value = this.context().flow.get(this.attributeValue);
                    if (value === undefined) {
                        this.warn(`Flow context variable '${this.attributeValue}' not found`);
                    }
                    break;

                case 'global':
                    // Get value from global context
                    value = this.context().global.get(this.attributeValue);
                    if (value === undefined) {
                        this.warn(`Global context variable '${this.attributeValue}' not found`);
                    }
                    break;

                default:
                    throw new Error(`Unknown value type: ${this.valueType}`);
            }

            return value;
        }

        ensureAttributeStructure(msg) {
            if (typeof msg !== 'object' || msg === null) {
                throw new Error('Message must be an object');
            }

            if (!msg.attributes || typeof msg.attributes !== 'object' || Array.isArray(msg.attributes)) {
                msg.attributes = {};
            }
        }

        updateStatus(key, value) {
            this.status({
                fill: "green",
                shape: "dot",
                text: `${key}: ${value}`
            });
        }

        handleError(err, msg) {
            this.error(`Error setting attribute: ${err.message}`, msg, err);
            this.status({
                fill: "red",
                shape: "ring",
                text: "Error"
            });
        }

        handleClose() {
            this.status({});
        }
    }

    RED.nodes.registerType("sinch-set-attribute", SinchSetAttributeNode);
}