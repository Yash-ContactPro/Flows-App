const { sendMessage, updateConversation } = require("../../apis/conv-api");
const { getToken } = require("../../apis/auth");
const { tryToParseJSON } = require("../../utils/helpers");
const SessionManager = require("../../session/session-manager");
const SilenceTracker = require("../../session/silence-tracker");
const { stopConversation } = require("../../session/sinch-conversation-manger");

module.exports = function (RED) {
	class Send {
		constructor(config) {
			this.config = config;
			RED.nodes.createNode(this, config);

			// Validate configuration
			if (!this.config.projectId || !this.config.region || !this.config.keyId || !this.config.appId || !this.credentials?.keySecret) {
				this.status({ fill: "red", shape: "ring", text: "Missing configuration" });
				this.error("Sinch Send Message node is not fully configured");
				return;
			}

			// Configuration looks good
			if(this.config.postSendAction === "waitForUserResponse"){
				this.status({ fill: "yellow", shape: "dot", text: "will wait for user response" });
			}else if (this.config.postSendAction === "endConversation"){
				this.status({ fill: "grey", shape: "dot", text: "Conversation will be ended here" });
			}else{
				this.status({ fill: "green", shape: "dot", text: "Ready" });
			}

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

			// Initialize session manager
			this.sessionManager = new SessionManager();

			// Initialize silence tracker with the new module
			this.silenceTracker = new SilenceTracker({
				sessionManager: this.sessionManager,
				convApiConfig: this.convApiConfig,
				errorHandler: (msg, error) => this.error(msg, error),
				redisClient: this.sessionManager.redis,
				// Configure waiting times
				waitingTimes: [
					1 * 60 * 1000,  // 1 minute for Stage 0 reminder
					30 * 1000       // 30 seconds for Stage 1 end session
				],
				// Configure messages
				messages: {
					reminder: "Still waiting for a response...",
					sessionEnd: "No response received. Session ended."
				}
			});

			this.on("input", async (msg, _, done) => {
				if (!this.convApiConfig || !this.convApiConfig.config) {
					this.error("Select or configure a Conversation API configuration");
					return;
				}

				const { config, credentials } = this.convApiConfig;
				if (!credentials) {
					this.error("Missing key secret in Conversation API configuration");
					return;
				}

				const { projectId, appId, region, keyId } = config;
				if (!projectId || !appId || !region || !keyId) {
					this.error("Incomplete Conversation API configuration");
					return;
				}

				const { keySecret } = credentials;
				if (!keySecret) {
					this.error("Missing KeySecret in Conversation API configuration");
					return;
				}

				const { message, templateId, contact, variables, template } = msg;
				if (!message && !templateId && !template) {
					this.error("No message nor template provided on input");
					return;
				}

				if (!contact) {
					this.error("No contact provided on input");
					return;
				}

				// Prepare message to send
				let messageToSend;
				if (template) {
					messageToSend = {
						template_message: template
					};
					delete msg.template;
				} else if (templateId) {
					messageToSend = {
						template_message: {
							omni_template: {
								template_id: templateId,
								version: "latest",
								parameters: tryToParseJSON(variables) || undefined,
							},
						},
					};
					delete msg.templateId;
				} else {
					messageToSend = message;
					delete msg.message;
				}

				const token = await getToken(keyId, keySecret);
				if (!token) {
					this.error("Invalid KeyId - KeySecret pair");
					return;
				}

				// Post-Send Actions (From Configuration)
				const waitForUserResponse = this.config.postSendAction === 'waitForUserResponse';
				const endConversation = this.config.postSendAction === 'endConversation';

				const messageMetadata = waitForUserResponse || msg.messageMetadata
					? {
						postbackNode: waitForUserResponse ? this._path : undefined,
						...msg.messageMetadata
					}
					: undefined;

				const conversationMetadata = {
					variables: JSON.stringify(variables),
					nextResponse: waitForUserResponse ? this._path : undefined,
				};

				// Send message
				sendMessage({
					projectId,
					token,
					region,
					message: messageToSend,
					contact,
					appId,
					messageMetadata,
					conversationMetadata,
				})
					.then(async (response) => {
						// Create or update session
						if (this.sessionManager) {
							const apiResponse = JSON.parse(response.body);
							const conversationId = msg.lastResponse?.message?.conversationId
								|| await this.sessionManager.getConversationId({ projectId, contact })
								|| null;

							try {
								const sessionPayload = {
									conversationId: conversationId,
									projectId: config.projectId,
									appId: config.appId,
									contact: contact,
									waitingForResponse: waitForUserResponse // For silence tracker
								};

								const messageObjToSend = {
									id: apiResponse?.message_id || null,
									direction: "OUTBOUND",
									message: (typeof messageToSend === "string")
										? tryToParseJSON(messageToSend)
										: messageToSend,
									timestamp: apiResponse?.accepted_time || Date.now(),
								};

								// Create or append to session
								await this.sessionManager.createOrAppend(sessionPayload, messageObjToSend);

								// Start silence tracker if waiting for response
								if (waitForUserResponse && conversationId) {
									await this.silenceTracker.start(conversationId, 0);
								}

								// End conversation if requested
								if (endConversation) {
									// End Redis session
									await this.sessionManager.endSession({
										projectId: config.projectId,
										conversationId: conversationId,
										contact: contact,
										conversationStatus: "COMPLETED",
									});

									// Stop Sinch Conversation
									await stopConversation({
										projectId: config.projectId,
										token: token,
										region: region,
										conversationId: conversationId,
									}).catch((error) => {
										this.error(`Failed to stop Sinch Conversation: ${error}`);
									});
								}

							} catch (error) {
								this.error(`Failed to handle session: ${error}`);
							}
						}

						if (waitForUserResponse) {
							done(); // Wait for user response
						} else {
							this.send([msg, null]);
						}
					})
					.catch((error) => {
						this.error(`Failed to send message: ${error}`);
						this.send([null, { ...msg, error }]);
					});
			});

			// this.on("close", async () => {
			// 	if (this.silenceTracker) {
			// 		await this.silenceTracker.cleanup();
			// 	}
			// });
		}

		async onResponse(msg) {
			const { conversationMetadata, lastResponse } = msg;
			const { conversationId } = lastResponse.message;
			const { convApiConfig } = this;

			if (!conversationId) {
				this.error("No conversationId in response");
				return;
			}

			//! CRITICAL: Cancel silence tracker IMMEDIATELY when user responds
			await this.silenceTracker.cancel(conversationId);

			const { credentials, config } = convApiConfig;
			const { keySecret } = credentials;
			const { projectId, region, keyId } = config;

			const token = await getToken(keyId, keySecret);
			if (!token) {
				this.error("Invalid KeyId - KeySecret pair");
				return;
			}

			if (conversationMetadata && conversationMetadata.nextResponse) {
				delete conversationMetadata.nextResponse;
			}

			if (conversationMetadata && conversationId) {
				await updateConversation({
					projectId,
					token,
					region,
					conversationId,
					conversationMetadata,
				})
					.catch((error) => {
						this.error(error);
					})
					.then(() => {
						this.send([msg, null]);
					});
			}

			// Update session with user response
			if (this.sessionManager) {
				const { contact } = msg;
				const messageObj = lastResponse?.message || null;

				if (!contact || !messageObj) {
					this.error("Failed to handle session: missing contact or message object");
					return;
				}

				const ReceivedMessage = {
					id: messageObj.id,
					direction: messageObj.direction || "INBOUND",
					message: messageObj.contactMessage || {},
					timestamp: messageObj.acceptTime || Date.now(),
				};

				try {
					const sessionPayload = {
						conversationId: conversationId || null,
						projectId: config.projectId,
						appId: config.appId,
						contact: contact,
						waitingForResponse: false // Mark as not waiting
					};

					// Log the response message to Redis
					await this.sessionManager.createOrAppend(sessionPayload, ReceivedMessage);

				} catch (error) {
					this.error(`Failed to handle session: ${error}`);
				}
			}
		}
	}

	RED.nodes.registerType("sinch-send", Send, {
		credentials: {
			keySecret: { type: "password" }
		}
	});
};