module.exports = function (RED) {
    class CProConfigNode {
        constructor(config) {
            RED.nodes.createNode(this, config);
            const node = this;

            node.host = config.host;
            node.lastRefresh = config.lastRefresh;
            node._configCache = config.cproSettings;

            // Public getter
            node.getConfig = () => node._configCache;

        }

    }

    RED.nodes.registerType("cpro-config", CProConfigNode);

    RED.httpAdmin.get("/cpro-config/fetch", RED.auth.needsPermission("cpro-config.read"), async (req, res) => {
        try {

            // TODO: API call will go here

            const responseData = {
                host: "https://demo.contactpro.me",
                convApiProjectId: "4e27c158-eed8-449a-adbc-bd5db1a3a771",
                convApiAppId: "01KDDGXF7SRPWWNYJJ6EKVSS63",
                convApiToken: "12345",
                queues: [
                    {
                        channel: "TELEGRAM",
                        queue: "01KDDGXF7SRPWWNYJJ6EKVSS63@telegram.sinchconversation.com"
                    },
                    {
                        channel: "WHATSAPP",
                        queue: "01KDDGXF7SRPWWNYJJ6EKVSS63@whatsapp.sinchconversation.com"
                    },
                    {
                        channel: "SINCH_CHAT",
                        queue: "01KDDGXF7SRPWWNYJJ6EKVSS63@nativechannel.sinchconversation.com"
                    }
                ],
                eventWebhook: {
                    url: "/webhooks/cpro/conversations/*",
                    key: "25d07202-c385-404f-bf7f-8e6bc89fe0dd",
                    secret: "12345"
                },
                receiveWebhook: {
                    url: "/webhooks/cpro/messages:send",
                    key: "25d07202-c385-404f-bf7f-8e6bc89fe0dd",
                    secret: "12345"
                }
            }

            res.status(200).json({ ...responseData, lastRefresh: Date.now() });

        } catch (error) {
            console.error(error);
            res.status(500).send({ message: "Failed to fetch config", error: error.message });
        }
    });
}