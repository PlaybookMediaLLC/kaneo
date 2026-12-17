import { all, onConversation } from "./conversation-seed.fixture";

export const listQuillsConversations = all;
export const getQuillsConversation = onConversation();
export const exportQuillsConversationTranscript = onConversation(() => ({
  query: { format: "pdf" },
}));
export const listQuillsConversationFiles = onConversation();
