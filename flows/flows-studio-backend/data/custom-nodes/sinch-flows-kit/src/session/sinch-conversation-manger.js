const got = require("got");
const { getConvAPIURL } = require("../utils/helpers");

const stopConversation = async ({ projectId, token, region, conversationId, contact }) => {
    return got({
        method: "POST",
        url: `${getConvAPIURL(projectId, region)}/conversations/${conversationId}:stop`,
        headers: {
            accept: "application/json",
            Authorization: `Bearer ${token}`,
            "content-type": "application/json",
        },
    });
};

module.exports = {
    stopConversation,
};