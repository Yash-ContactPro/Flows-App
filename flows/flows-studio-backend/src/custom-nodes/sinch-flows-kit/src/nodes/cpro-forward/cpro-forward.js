const crypto = require("crypto");
const axios = require("axios");
const SessionManager = require("../../session/session-manager");

module.exports = function (RED) {

    class CProForward {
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

            this.processingQueue = this.config.processingQueue;
            if (!this.processingQueue) {
                this.status({ fill: "red", shape: "ring", text: "Queue not set" });
                this.error("queue not set");
                return;
            }

            this.status({ fill: "green", shape: "dot", text: "active" });

            this.on("input", async (msg) => {
                try {
                    // Get cpro-config
                    const cProConfig = this.cProConfigNode._configCache;
                    const { host, convApiProjectId, convApiAppId, convApiToken } = cProConfig;

                    if (!host || !convApiProjectId || !convApiAppId || !convApiToken) {
                        this.error("Invalid cpro-config");
                        return;
                    }

                    // Get convApiMessage
                    const convApiMessage = msg.lastResponse?.message;
                    if (!convApiMessage) {
                        this.error("Missing lastResponse.message");
                        return;
                    }

                    /* ================================
                       Build ContactPro Payload
                    ================================= */

                    const channel = msg.lastResponse?.channelIdentity?.channel || this.getChannelFromQueue(this.processingQueue);

                    const payload = {
                        app_id: convApiAppId,
                        projectId: convApiProjectId,
                        accepted_time: msg.lastResponse.acceptedTime,
                        event_time: msg.lastResponse.eventTime,
                        message: {
                            id: convApiMessage.id,
                            direction: convApiMessage.direction,
                            contact_message: this.objectCamelToSnakeCase(convApiMessage.contactMessage),
                            channel_identity: convApiMessage.channelIdentity,
                            conversation_id: convApiMessage.conversationId,
                            contact_id: convApiMessage.contactId,
                            metadata: "",
                            accept_time: msg.lastResponse.acceptedTime
                        }
                    };

                    /* ================================
                       Signature (HMAC)
                    ================================= */

                    const msg_timestamp = String(Math.round(Date.now() / 1000));
                    const msg_nonce = this.randomString(26);
                    const msg_secret = convApiToken;

                    const signedData =
                        JSON.stringify(payload) + "." + msg_nonce + "." + msg_timestamp;

                    const msg_signature = crypto
                        .createHmac("sha256", msg_secret)
                        .update(signedData)
                        .digest("base64");

                    /* ================================
                       HTTP Call to ContactPro
                    ================================= */

                    const url = `${host}/sms/sinchconversation/all`;

                    const headers = {
                        "x-sinch-webhook-signature-algorithm": "HmacSHA256",
                        "x-sinch-webhook-signature-timestamp": msg_timestamp,
                        "x-sinch-webhook-signature": msg_signature,
                        "x-sinch-webhook-signature-nonce": msg_nonce,
                        "content-type": "application/json"
                    };

                    try {
                        const response = await axios.post(url, payload, { headers: headers });
                        msg.cproResponse = response.data;
                    } catch (err) {
                        this.status({ fill: "red", shape: "dot", text: "cpro failed" });
                        this.error(`[CProForward] CPro forward failed: ${err.message}`, msg);
                        return;
                    }

                    /* ================================
                        Conversation Mode Switch
                    ================================= */

                    try {
                        const projectId = msg.lastResponse?.projectId || convApiProjectId;
                        const appId = msg.lastResponse?.appId || convApiAppId;
                        const conversationId = convApiMessage.conversationId;
                        const contact = msg.contact || {};

                        if (conversationId || contact) {
                            
                            const result = await this.sessionManager.updateConversationMode(
                                {
                                    conversationId: conversationId,
                                    projectId: projectId,
                                    appId: appId,
                                    contact: contact,
                                },
                                "AGENT"
                            );

                            if (result == "OK") {
                                msg.conversationMode = "AGENT";
                            } else {
                                this.warn(`[CProForward] Mode update failed: ${result}`);
                            }
                        }
                    } catch (e) {
                        // Non-fatal: business action succeeded
                        this.warn(`[CProForward] conversationMode update error: ${e.message}`);
                    }


                    this.status({ fill: "green", shape: "dot", text: "sent" });
                    this.send(msg);

                } catch (err) {
                    this.status({ fill: "red", shape: "dot", text: "error" });
                    this.error(err.message || err, msg);
                }
            });
        }

        /* ================================
           Helpers (REUSED)
        ================================= */

        camelToSnakeCase(str) {
            return str
                .replace(/(.)([A-Z][a-z]+)/, '$1_$2')
                .replace(/([a-z0-9])([A-Z])/, '$1_$2')
                .toLowerCase();
        }

        objectCamelToSnakeCase(obj) {
            if (typeof obj !== 'object' || obj === null) return obj;
            let out = {};
            for (let k of Object.keys(obj)) {
                out[this.camelToSnakeCase(k)] = this.objectCamelToSnakeCase(obj[k]);
            }
            return out;
        }

        randomString(length) {
            const possible = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
            let text = "";
            for (let i = 0; i < length; i++) {
                text += possible.charAt(Math.floor(Math.random() * possible.length));
            }
            return text;
        }

        getChannelFromQueue(queue) {
            if (typeof queue === "string" && queue.includes("@")) {
                const split = queue.split("@");
                const channel = split[1].split(".")[0];

                const MAP = {
                    "MESSENGER": "FACEBOOK",
                    "APPLEBC": "APPLEBIZ"
                };

                return (MAP[channel] || channel).toUpperCase();
            }

            return "UNKNOWN";
        }
    }

    RED.nodes.registerType("cpro-forward", CProForward);
};
