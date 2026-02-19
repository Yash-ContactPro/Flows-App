const SessionManager = require("../../session/session-manager");
let webhookInitialized = false;
const eventNodes = new Set();

module.exports = function (RED) {

    class CProEvent {
        constructor(config) {
            this.config = config;
            RED.nodes.createNode(this, config);

            this.sessionManager = new SessionManager();

            this.cProConfigNode = RED.nodes.getNode(this.config.cProConfig);

            if (!this.cProConfigNode || !this.cProConfigNode._configCache) {
                this.status({ fill: "red", shape: "ring", text: "no config" });
                this.error("cpro-config not set");
                return;
            }

            this.cProConfig = this.cProConfigNode._configCache;
            this.cProEventWebhook = this.cProConfigNode._configCache.eventWebhook;

            // REGISTER INSTANCE
            eventNodes.add(this);

            // INIT WEBHOOK (only once globally)
            this.initWebhookOnce(RED);

            this.status({ fill: "green", shape: "dot", text: "active" });

            // CLEANUP
            this.on("close", () => {
                eventNodes.delete(this);
            });
        }

        initWebhookOnce(RED) {
            if (webhookInitialized) return;
            webhookInitialized = true;

            // dynamic URL path from config
            const URL = this.cProEventWebhook.url || "/webhooks/cpro/conversations/*";
            /* ================= EVENTS ================= */
            RED.httpNode.post(URL, (req, res) => {
                // AUTHORIZATION CHECK
                if (!this.validateBasicAuth(req.headers.authorization, this.cProEventWebhook.key, this.cProEventWebhook.secret)) {
                    res.status(401).send("Unauthorized");
                    return;
                }

                const event = {
                    payload: req.body,
                    ip: req.ip,
                    ts: Date.now(),
                    url: req.url || req.originalUrl
                }

                // FAN-OUT TO ALL NODE INSTANCES
                for (const node of eventNodes) {
                    try {
                        node.onCProEvent(event);
                    } catch (e) {
                        node.error("cpro-event dispatch error: " + e.message);
                    }
                }

                res.status(200).send("OK");
            });

        }

        // Called by webhook dispatcher
        async onCProEvent(event) {

            // STOP CONVERSATION EVENT
            if (event.url && event.url.match(/\/webhooks\/cpro\/conversations\/[A-Z0-9a-z]*:stop/)) {

                // GET CONVERSATION ID
                const conversationIdMatch = event.url.match(/\/conversations\/([^:]+)/);

                const conversationId = conversationIdMatch ? conversationIdMatch[1] : null;
                const channelIdentity = this.getChannelAndIdentity(event);
                const projectId = this.config.projectId;
                const appId = event.payload?.appId;

                if (!conversationId || !channelIdentity) return;

                // Prepare msg object to send to next node
                const msg = {
                    payload: {
                        ...event.payload,
                        event: "stopConversation",
                        conversationId: conversationId,
                    },
                    contact: {
                        channelIdentities: channelIdentity
                    },
                    meta: {
                        ip: event.ip,
                        ts: event.ts,
                        path: event.path
                    }
                }

                // Update conversation mode to 'bot' in session
                const result = await this.sessionManager.updateConversationMode(
                    {
                        conversationId: conversationId,
                        projectId: projectId,
                        appId: appId,
                        contact: {
                            channelIdentities: channelIdentity
                        }
                    },
                    "BOT"
                );

                // Update conversation mode in msg if successful
                if (result == "OK") {
                    msg.conversationMode = "BOT";
                }

                this.send(msg);
            }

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
    }

    RED.nodes.registerType("cpro-event", CProEvent);
};
