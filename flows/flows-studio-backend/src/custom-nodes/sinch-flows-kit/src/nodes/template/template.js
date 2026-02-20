const { getToken } = require("../../apis/auth");
const { listTemplates } = require("../../apis/conv-api");
const { tryToParseJSON } = require("../../utils/helpers");
const GetNode = require("../../utils/get-node");

module.exports = function (RED) {
  class Template {
    constructor(config) {
      this.config = config;
      RED.nodes.createNode(this, config);

      if (!this.config.projectId || !this.config.region || !this.config.keyId || !this.credentials?.keySecret) {
        this.status({ fill: "red", shape: "ring", text: "Missing configuration" });
        this.error("Sinch Template node is not fully configured");
        return;
      }

      this.status({ fill: "green", shape: "dot", text: "Ready" });

      if(!this.config.template) {
        this.status({ fill: "yellow", shape: "ring", text: "No template selected" });
      }

      this.on("input", (msg, _, done) => {
        const template = this.config.template;
        if (!template) {
          this.error("No template selected in the configuration");
          done();
        }

        const newMessage = { ...msg, templateId: template };
        this.send(newMessage);
      });
    }
  }

  // API endpoint for fetching templates
  RED.httpAdmin.post(
    "/sinch-conversation-api/templates",
    RED.auth.needsPermission("flows.write"),
    async (req, res) => {
      const { projectId, keyId, keySecret, region } = req.body;

      if (!projectId || !keyId || !keySecret || !region) {
        return res.status(400).json({ error: "Missing required parameters" });
      }

      try {
        const token = await getToken(keyId, keySecret);
        if (!token) {
          return res.status(401).json({ error: "Authentication failed" });
        }

        const response = await listTemplates({ projectId, token, region });
        const { templates } = tryToParseJSON(response.body);

        res.json({ templates: templates || [] });
      } catch (error) {
        console.error("Error fetching templates:", error);
        res.status(500).json({ error: "Failed to fetch templates" });
      }
    }
  );

  RED.nodes.registerType("sinch-template", Template, {
    credentials: {
      keySecret: { type: "password" }
    }
  });
};
