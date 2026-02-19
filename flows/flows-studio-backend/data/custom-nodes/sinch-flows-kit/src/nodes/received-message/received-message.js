const { registerTrigger } = require("../../apis/callbacks");
const { getToken } = require("../../apis/auth");
const { listApps } = require("../../apis/conv-api");
const { tryToParseJSON } = require("../../utils/helpers");
const SessionManager = require("../../session/session-manager");

module.exports = function (RED) {
	class ReceivedMessage {
		constructor(config) {
			RED.nodes.createNode(this, config);
			this.config = config;

			if (!this.config.projectId || !this.config.region || !this.config.keyId || !this.config.appId || !this.credentials?.keySecret) {
				this.status({ fill: "red", shape: "ring", text: "Missing configuration" });
				this.error("Sinch Received Message node is not fully configured");
				return;
			}

			// Configuration looks good
			this.status({ fill: "green", shape: "dot", text: "Ready" });

			// prepare convApiConfig other uses
			this.convApiConfig = {
				config: {
					projectId: this.config.projectId,
					region: this.config.region,
					keyId: this.config.keyId,
					appId: this.config.appId,
				},
				credentials: this.credentials
			};

			// Initialize Session Manager
			this.sessionManager = new SessionManager();

			const removeCallback = registerTrigger(this);
			this.on("close", removeCallback);
		}

		async onMessageIn(inboundMessage) {

			let session = null;

			if (this.sessionManager) {
				try {
					session = await this.handleSession(inboundMessage);
				} catch (error) {
					this.error(`Session Management error`, error);
					inboundMessage.sessionError = error.message;
				}
			}

			// Determine conversation mode
			const mode = session?.conversationMode || 'BOT';
			inboundMessage.conversationMode = mode; // Attach mode to inbound message

			// Send to output port (Agent) 
			if (mode === 'AGENT') {
				this.send([null, inboundMessage]);
				return;
			}

			// Send to output port (Bot)
			this.send([inboundMessage, null]);
		}

		/**
		 * Handles session creation or appending to existing session.
		 * @param {Object} inboundMessage - The message coming from the API.
		 * @throws {Error} - If lastResponse or payload is missing or if appId or conversationId is missing.
		 */
		async handleSession(inboundMessage) {
			const { lastResponse, contact } = inboundMessage;

			if (!lastResponse) {
				throw new Error("Cannot handle session: missing lastResponse and contact");
			}

			const projectId = lastResponse?.projectId || null;
			const appId = lastResponse?.appId || null;
			const messageObj = lastResponse?.message || null;
			const conversationId = messageObj?.conversationId || null;

			if (!appId || !conversationId || !projectId || !messageObj) {
				throw new Error("Cannot handle session: missing appId, conversationId, or projectId");
			}

			const payload = {
				conversationId: conversationId,
				projectId: projectId,
				appId: appId,
				contact: contact || {},
				conversationMode: "BOT", // Default mode for inbound messages, will used for new sessions only
			}

			const message = {
				id: messageObj.id,
				direction: messageObj.direction || "INBOUND",
				message: messageObj.contactMessage || {},
				timestamp: messageObj.acceptTime || Date.now(),
			}

			// Create or append to session
			const session = await this.sessionManager.createOrAppend(payload, message);

			return session;
		}
	}

	RED.httpAdmin.post(
		"/sinch-conversation-api/apps",
		RED.auth.needsPermission("flows.write"),
		async (req, res) => {
			const { projectId, keyId, keySecret, region } = req.body;
			if (!projectId || !keyId || !keySecret || !region)
				return res.sendStatus(400);
			const token = await getToken(keyId, keySecret);
			if (!token) return res.sendStatus(401);
			listApps({ projectId, token, region })
				.then(({ body }) => {
					const { apps } = tryToParseJSON(body);
					res.send({ apps });
				})
				.catch(() => res.sendStatus(500));
		}
	);

	RED.httpAdmin.get(
		"/sinch-conversation-api/config-profiles",
		RED.auth.needsPermission("flows.write"),
		async function (req, res) {
			try {

				// TODO: Get real config profiles from database

				// Mocked data for demonstration purposes
				const data = {
					configProfiles: [
						{
							name: "localhost",
							projectId: "4e27c158-eed8-449a-adbc-bd5db1a3a771",
							region: "eu",
							keyId: "5ff62fc6-88ce-4fb9-9eb9-b4f1ed78e6c6",
							keySecret: "n8nr~34T131V8rWKRptdT-~Bcy"
						},
						{
							name: "Production",
							projectId: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
							region: "us",
							keyId: "0a1b2c3d-4e5f-6789-0abc-def123456789",
							keySecret: "XyZ12-34aBcD56efGHi78JkLmN"
						}
					]
				}

				res.json(data);
			} catch (err) {
				res.status(500).json({ error: err.message });
			}
		}
	);

	RED.httpAdmin.get(
		"/sinch-conversation-api/channels",
		RED.auth.needsPermission("flows.write"),
		async function (req, res) {
			try {

				// TODO: Get real apps from database

				// Mocked data for demonstration purposes
				const data = {
					channels: ["WHATSAPP", "TELEGRAM", "SINCH_CHAT"]
				}

				res.json(data);

			} catch (error) {
				res.status(500).json({ error: error.message });
			}
		}
	)


	RED.nodes.registerType("sinch-received-message", ReceivedMessage, {
		credentials: {
			keySecret: { type: "password" }
		}
	});
};
