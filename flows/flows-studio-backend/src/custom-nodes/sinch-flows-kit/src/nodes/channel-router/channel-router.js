module.exports = function (RED) {

    class SinchChannelRouter {
        constructor(config) {
            RED.nodes.createNode(this, config);

            this.node = this;

            // Normalize and freeze channels configuration
            this.channels = Array.isArray(config.channels)
                ? config.channels.map(c => String(c).toLowerCase())
                : [];

            // Precompute channel → output index map (O(1) routing)
            this.channelMap = Object.create(null);
            this.channels.forEach((channel, index) => {
                this.channelMap[channel] = index;
            });

            // Track status timer to avoid memory leaks
            this.statusTimer = null;

            // Bind handlers to preserve `this`
            this.onInput = this.onInput.bind(this);
            this.onClose = this.onClose.bind(this);

            // Initial node status
            this.resetStatus();

            // Register handlers
            this.node.on("input", this.onInput);
            this.node.on("close", this.onClose);
        }

        // Reset node status to idle/ready
        resetStatus() {
            this.node.status({
                fill: "green",
                shape: "dot",
                text: `${this.channels.length} channel${this.channels.length === 1 ? "" : "s"} configured`
            });
        }

        onInput(msg, send, done) {
            send = send || this.node.send.bind(this.node);
            done = done || function (err) {
                if (err) this.node.error(err, msg);
            }.bind(this);

            try {
                // Clear previous status timer (high-throughput safe)
                if (this.statusTimer) {
                    clearTimeout(this.statusTimer);
                    this.statusTimer = null;
                }

                // Extract incoming channel from message object
                const incomingChannel = this.extractChannelFromMsg(msg);

                // Prepare output array (channels + "Otherwise")
                const outputs = new Array(this.channels.length + 1).fill(null);

                if (!incomingChannel) {
                    // No channel info → route to "Otherwise"
                    outputs[this.channels.length] = msg;
                    this.node.status({ fill: "red", shape: "ring", text: "No channel found" });
                    this.node.warn("Message missing channel info. Routed to 'Otherwise'.", msg);
                } else {
                    const matchedIndex = this.channelMap[incomingChannel];

                    if (matchedIndex !== undefined) {
                        // Channel matched → route to configured output
                        outputs[matchedIndex] = msg;
                        this.node.status({
                            fill: "green",
                            shape: "dot",
                            text: `Routed: ${incomingChannel.toUpperCase()}`
                        });
                    } else {
                        // Channel not configured → route to "Otherwise"
                        outputs[this.channels.length] = msg;
                        this.node.status({
                            fill: "yellow",
                            shape: "dot",
                            text: `Unmatched: ${incomingChannel.toUpperCase()}`
                        });
                    }
                }

                // Send routed message
                send(outputs);

                // Restore idle status after short delay
                this.statusTimer = setTimeout(() => {
                    this.resetStatus();
                    this.statusTimer = null;
                }, 3000);

                done();

            } catch (error) {
                this.node.status({ fill: "red", shape: "ring", text: "Router error" });
                this.node.error("Sinch Channel Router error: " + error.message, msg);
                done(error);
            }
        }

        onClose(removed, done) {
            // Cleanup timers on redeploy / shutdown
            if (this.statusTimer) {
                clearTimeout(this.statusTimer);
                this.statusTimer = null;
            }
            this.node.status({});
            if (done) done();
        }

        /**
         * Extracts the channel from a message object in priority order.
         * If none are found, returns null.
         * @param {Object} msg - The message object to extract the channel from
         * @returns {string|null} The extracted channel, or null if none are found
         */
        extractChannelFromMsg(msg) {
            return (msg.activeChannel ||
                msg.contact?.channelIdentities?.[0]?.channel ||
                msg.lastResponse?.message?.channelIdentity?.channel
            )?.toLowerCase();
        }
    }

    RED.nodes.registerType("sinch-channel-router", SinchChannelRouter);
};
