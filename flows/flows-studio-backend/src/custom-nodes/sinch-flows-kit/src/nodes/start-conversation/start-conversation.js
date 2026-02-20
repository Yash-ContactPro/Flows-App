module.exports = function (RED) {
	class StartConversation {
		constructor(config) {
			this.config = config;
			RED.nodes.createNode(this, config);
			this.channelIdentities = config.channelIdentities;

			if (!this.channelIdentities || this.channelIdentities.length === 0) {
				this.status({
					fill: "red",
					shape: "ring",
					text: "Missing configuration"
				});
				this.error("No channel identities configured");
				return;
			}

			this.status({
				fill: "green",
				shape: "dot",
				text: `${this.channelIdentities.length} channel identit${this.channelIdentities.length === 1 ? "y" : "ies"} configured`
			});

			this.on("input", (msg) => {
				const processedChannelIdentities = [];
				let hasError = false;

				this.channelIdentities.forEach((ci) => {
					if (!ci.channel || !ci.identity || !ci.identityType) {
						this.error("Missing channel identity configuration");
						hasError = true;
						return;
					}

					let resolvedIdentity = null;

					try {
						switch (ci.identityType) {
							case "str":
								// Direct string value
								resolvedIdentity = ci.identity;
								break;

							case "msg":
								// Get value from msg object using dot notation
								resolvedIdentity = RED.util.getMessageProperty(msg, ci.identity);
								if (resolvedIdentity === undefined) {
									this.warn(`msg.${ci.identity} is undefined for channel ${ci.channel}`);
									return;
								}
								break;

							case "flow":
								// Get value from flow context
								resolvedIdentity = this.context().flow.get(ci.identity);
								if (resolvedIdentity === undefined) {
									this.warn(`flow.${ci.identity} is undefined for channel ${ci.channel}`);
									return;
								}
								break;

							case "global":
								// Get value from global context
								resolvedIdentity = this.context().global.get(ci.identity);
								if (resolvedIdentity === undefined) {
									this.warn(`global.${ci.identity} is undefined for channel ${ci.channel}`);
									return;
								}
								break;

							default:
								this.error(`Unknown identity type: ${ci.identityType}`);
								hasError = true;
								return;
						}

						if (resolvedIdentity) {
							processedChannelIdentities.push({
								channel: ci.channel,
								identity: String(resolvedIdentity) // Ensure it's a string
							});
						}
					} catch (error) {
						this.error(`Error resolving identity for channel ${ci.channel}: ${error.message}`);
						hasError = true;
					}
				});

				if (hasError) {
					this.status({
						fill: "red",
						shape: "ring",
						text: "Configuration error"
					});
					return;
				}

				if (processedChannelIdentities.length === 0) {
					this.warn("No valid channel identities resolved");
					this.status({
						fill: "yellow",
						shape: "ring",
						text: "No identities resolved"
					});
					return;
				}

				// Parse variables if it's a JSON string
				let variables = {};
				if (config.variables) {
					try {
						variables = typeof config.variables === 'string'
							? JSON.parse(config.variables)
							: config.variables;
					} catch (error) {
						this.warn(`Invalid JSON in variables: ${error.message}`);
					}
				}

				const newMessage = {
					...msg,
					contact: {
						channelIdentities: processedChannelIdentities
					},
					variables: variables,
				};

				this.status({
					fill: "green",
					shape: "dot",
					text: `${processedChannelIdentities.length} channel(s) ready`
				});

				this.send(newMessage);
			});
		}
	}

	RED.nodes.registerType("sinch-start-conversation", StartConversation);
};