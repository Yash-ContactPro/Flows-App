module.exports = function (RED) {
    class SinchDashboardConfiguration {
        constructor(config) {
            RED.nodes.createNode(this, config);
            this.config = config;
        }
    }

    RED.nodes.registerType("sinch-dashboard-configuration", SinchDashboardConfiguration, {
        credentials: {
            keySecret: {
                type: "text",
            },
        },
    });
}