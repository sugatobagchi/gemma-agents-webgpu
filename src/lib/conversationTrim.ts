import type { Conversation, Engine, Message } from "@litert-lm/core";
import { MAX_HISTORY_TURNS_BEFORE_SEARCH } from "@/lib/searchContext";

export async function appendCachedExchange(
  engine: Engine,
  conversation: Conversation,
  userText: string,
  assistantText: string,
): Promise<Conversation> {
  const history = conversation.getHistory();
  const exchange: Message[] = [
    { role: "user", content: userText },
    { role: "assistant", content: assistantText },
  ];

  await conversation.delete();

  return engine.createConversation({
    preface: {
      messages: [...history, ...exchange],
    },
  });
}

export async function trimConversationForSearch(
  engine: Engine,
  conversation: Conversation,
): Promise<Conversation> {
  const history = conversation.getHistory();
  const systemMessages = history.filter((message) => message.role === "system");
  const dialogue = history.filter((message) => message.role !== "system");
  const maxMessages = MAX_HISTORY_TURNS_BEFORE_SEARCH * 2;

  if (dialogue.length <= maxMessages) {
    return conversation;
  }

  const trimmedDialogue = dialogue.slice(-maxMessages);
  await conversation.delete();

  return engine.createConversation({
    preface: {
      messages: [...systemMessages, ...trimmedDialogue],
    },
  });
}
