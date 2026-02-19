import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import API from "../utils/api";

const ConversationDetails = () => {
  const [conversation, setConversation] = useState(null);
  const [loading, setLoading] = useState(false);

  const { identifier } = useParams();

  const fetchConversation = async () => {
    try {
      setLoading(true);
      const response = await API.get(`/conversations/messages/${identifier}`);
      setConversation(response.data.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConversation();
  }, [identifier]);

  if (loading) return <div className="p-6">Loading...</div>;
  if (!conversation) return <div className="p-6">No Data Found</div>;

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-6">Conversation Details</h2>

      <div className="bg-white p-6 rounded-xl shadow-md">
        <p>
          <strong>User Identity:</strong> {conversation.user}
        </p>
        <p>
          <strong>Channel:</strong> {conversation.channel}
        </p>
        <p>
          <strong>Status:</strong> {conversation.status}
        </p>

        <hr className="my-4" />

        <h3 className="font-semibold mb-4">Messages</h3>

        {conversation.messages?.map((msg, index) => (
          <div
            key={index}
            className={`mb-3 p-3 rounded-lg ${
              msg.direction === "OUTBOUND"
                ? "bg-gray-200"
                : "bg-blue-100 text-right"
            }`}
          >
            <p className="text-sm">{msg.text}</p>
            <p className="text-xs text-gray-500">
              {msg.timestamp ? new Date(msg.timestamp).toLocaleString() : "-"}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ConversationDetails;
