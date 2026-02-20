let webhookInitialized = false;
const receiveNodes = new Set();

module.exports = function (RED) {
    class CProReceive {
        constructor(config) {
            this.config = config;
            RED.nodes.createNode(this, config);

            this.cProConfigNode = RED.nodes.getNode(this.config.cProConfig);

            if (!this.cProConfigNode || !this.cProConfigNode._configCache) {
                this.status({ fill: "red", shape: "ring", text: "no config" });
                this.error("cpro-config not set");
                return;
            }

            this.cProReceiveWebhook = this.cProConfigNode._configCache.receiveWebhook;

            // REGISTER INSTANCE
            receiveNodes.add(this);

            // INIT WEBHOOK (only once globally)
            this.initWebhookOnce(RED);

            this.status({ fill: "green", shape: "dot", text: "active" });

            // CLEANUP
            this.on("close", () => {
                receiveNodes.delete(this);
            });
        }

        initWebhookOnce(RED) {
            if (webhookInitialized) return;
            webhookInitialized = true;

            // dynamic URL path from config
            const URL = this.cProReceiveWebhook.url || "/webhooks/cpro/messages:send";

            /* ================= RECEIVE ================= */
            RED.httpNode.post(URL, (req, res) => {
                const payload = req.body;

                const msg = {
                    type: "message",
                    payload: payload,
                    headers: req.headers,
                    ip: req.ip,
                    ts: Date.now(),
                    path: req.originalUrl
                };

                // FAN-OUT TO ALL NODE INSTANCES
                for (const node of receiveNodes) {
                    try {
                        node.onCProMessage(msg);
                    } catch (e) {
                        node.error("cpro-receive dispatch error: " + e.message);
                    }
                }

                res.status(200).send("OK");
            });
        }

        // Called by webhook dispatcher
        onCProMessage(msg) {
            // AUTHORIZATION CHECK
            if (!this.validateBasicAuth(msg.headers.authorization, this.cProReceiveWebhook.key, this.cProReceiveWebhook.secret)) {
                this.error("[CPro-Receive] Unauthorized request");
                return;
            }

            // Get the channel and identity from the message payload
            const channelAndIdentity = this.getChannelAndIdentity(msg);
            const message = this.getMessage(msg);

            if (!channelAndIdentity || !message) {
                this.error("[CPro-Receive] Invalid message payload");
                return;
            }

            this.send({
                payload: msg.payload,
                contact: {
                    channelIdentities: channelAndIdentity
                },
                message: JSON.stringify(message),
                meta: {
                    endpoint: msg.endpoint,
                    ip: msg.ip,
                    ts: msg.ts,
                    path: msg.path
                }
            });
        }

        validateBasicAuth(authHeader, key, secret) {
            if (!authHeader || !key || !secret) return false;
            const auth64 = new Buffer(key + ":" + secret).toString("base64");
            return (authHeader === "Basic " + auth64);
        }

        getChannelAndIdentity(msg) {
            if (
                Array.isArray(msg.payload?.recipient?.identified_by?.channel_identities) &&
                msg.payload.recipient.identified_by.channel_identities.length !== 0
            ) {
                return msg.payload.recipient.identified_by.channel_identities;
            }

            return null;
        }

        getMessage(msg) {
            let newMessage;

            if (msg.payload?.message) {
                if (msg.payload.message.text_message) {
                    newMessage = {
                        text_message: {
                            text: msg.payload.message.text_message.text
                        }
                    };
                } else if (msg.payload.message.template_message) {
                    newMessage = {
                        template_message: {
                            channel_template: {
                                WHATSAPP: {
                                    template_id: msg.payload.message.template_message.channel_template.WHATSAPP.template_id,
                                    language_code: msg.payload.message.template_message.channel_template.WHATSAPP.language_code,
                                    version: 'latest'
                                }
                            }
                        }
                    };
                } else if (msg.payload.message.media_message) {
                    newMessage = {
                        media_message: {
                            url: msg.payload.message.media_message.url
                        }
                    };
                } else {
                    node.error('Unknown message type.');
                }
            }

            return msg.payload.message;
        }
    }

    RED.nodes.registerType("cpro-receive", CProReceive);
};
