import {
    List,
    ActionPanel,
    Action,
    Icon,
    showToast,
    Toast,
    Color,
} from "@raycast/api";
import { useState, useEffect, useCallback } from "react";
import {
    getOpenAIClient,
    ChatMessage,
} from "./api/openai";
import { memoTools, executeTool } from "./tools/memo-tools";
import {
    Conversation,
    saveConversation,
    createConversation,
    generateTitle,
} from "./storage/conversations";

interface Props {
    existingConversation?: Conversation;
}

const SYSTEM_PROMPT = `You are a helpful AI assistant that manages the user's memos. You have access to tools to search, create, update, and organize memos.

When the user asks about their notes or memos:
1. Use search_memos to find relevant content
2. Use list_recent_memos to show recent notes
3. Use create_memo to add new notes
4. Use update_memo to modify existing notes
5. Use organize_memos to help with organization

Always be concise and helpful. When showing memos, format them nicely. When creating memos, confirm what was created.`;

interface QAPair {
    question: string;
    answer: string;
}

// Format all Q&A pairs with "boxed" styling using blockquotes
function formatAllQA(pairs: QAPair[], pendingQuestion?: string): string {
    if (pairs.length === 0 && !pendingQuestion) {
        return `# Ask Anything

*Type your question above and press Enter*

---

**I can help you:**
- 🔍 Search through your memos
- 📝 Create new memos  
- ✏️ Update existing memos
- 🏷️ Organize with tag suggestions`;
    }

    let markdown = "";

    for (const pair of pairs) {
        // Question styled as a quote block
        markdown += `${pair.question}\n\n`;
        // Answer with full markdown support
        markdown += `${pair.answer}\n\n---\n\n`;
    }

    if (pendingQuestion) {
        markdown += `${pendingQuestion}\n\n*Thinking...*`;
    }

    return markdown;
}

export default function QuickAI(props: Props = {}) {
    const [conversation, setConversation] = useState<Conversation | null>(
        props.existingConversation || null
    );
    const [query, setQuery] = useState("");
    const [qaPairs, setQaPairs] = useState<QAPair[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);

    useEffect(() => {
        if (!conversation) {
            createConversation().then((conv) => {
                setConversation(conv);
            });
        }
        if (props.existingConversation) {
            loadQAPairsFromConversation(props.existingConversation);
        }
    }, []);

    const loadQAPairsFromConversation = (conv: Conversation) => {
        const userMsgs = conv.messages.filter(m => m.role === "user");
        const assistantMsgs = conv.messages.filter(m => m.role === "assistant" && m.content);

        const pairs: QAPair[] = [];
        for (let i = 0; i < userMsgs.length; i++) {
            pairs.push({
                question: userMsgs[i].content || "",
                answer: assistantMsgs[i]?.content || "",
            });
        }
        setQaPairs(pairs);
    };

    const sendMessage = useCallback(
        async (userMessage: string) => {
            if (!conversation || !userMessage.trim()) return;

            const client = getOpenAIClient();
            if (!client.isConfigured()) {
                showToast({
                    style: Toast.Style.Failure,
                    title: "OpenAI API not configured",
                    message: "Please set your API key in extension preferences",
                });
                return;
            }

            const trimmedMessage = userMessage.trim();
            setPendingQuestion(trimmedMessage);
            setQuery("");
            setIsLoading(true);

            const newUserMessage: ChatMessage = {
                role: "user",
                content: trimmedMessage,
            };

            const updatedMessages = [...conversation.messages, newUserMessage];
            const updatedConversation: Conversation = {
                ...conversation,
                messages: updatedMessages,
                updatedAt: new Date().toISOString(),
                title:
                    conversation.messages.length === 0
                        ? generateTitle([newUserMessage])
                        : conversation.title,
            };

            setConversation(updatedConversation);

            try {
                const messagesForAI: ChatMessage[] = [
                    { role: "system", content: SYSTEM_PROMPT },
                    ...updatedMessages,
                ];

                let response = await client.chat(messagesForAI, { tools: memoTools });
                let assistantMessage = response.choices[0].message;

                while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
                    updatedMessages.push(assistantMessage);

                    for (const toolCall of assistantMessage.tool_calls) {
                        const args = JSON.parse(toolCall.function.arguments);
                        const result = await executeTool(toolCall.function.name, args);

                        updatedMessages.push({
                            role: "tool",
                            content: result,
                            tool_call_id: toolCall.id,
                        });
                    }

                    const nextMessagesForAI: ChatMessage[] = [
                        { role: "system", content: SYSTEM_PROMPT },
                        ...updatedMessages,
                    ];
                    response = await client.chat(nextMessagesForAI, { tools: memoTools });
                    assistantMessage = response.choices[0].message;
                }

                updatedMessages.push(assistantMessage);
                const answer = assistantMessage.content || "";

                setQaPairs(prev => [...prev, { question: trimmedMessage, answer }]);
                setPendingQuestion(null);

                const finalConversation: Conversation = {
                    ...updatedConversation,
                    messages: updatedMessages,
                    updatedAt: new Date().toISOString(),
                };

                setConversation(finalConversation);
                await saveConversation(finalConversation);
            } catch (error) {
                showToast({
                    style: Toast.Style.Failure,
                    title: "Failed to send message",
                    message: String(error),
                });
                setPendingQuestion(null);
            } finally {
                setIsLoading(false);
            }
        },
        [conversation, qaPairs]
    );

    const handleSubmit = () => {
        if (query.trim()) {
            sendMessage(query);
        }
    };

    const regenerate = useCallback(async () => {
        if (qaPairs.length === 0) return;

        const lastPair = qaPairs[qaPairs.length - 1];

        if (conversation) {
            const messages = [...conversation.messages];
            let lastUserIdx = -1;
            for (let i = messages.length - 1; i >= 0; i--) {
                if (messages[i].role === "user") {
                    lastUserIdx = i;
                    break;
                }
            }
            if (lastUserIdx >= 0) {
                setConversation({
                    ...conversation,
                    messages: messages.slice(0, lastUserIdx),
                });
            }
        }

        setQaPairs(prev => prev.slice(0, -1));
        await sendMessage(lastPair.question);
    }, [qaPairs, conversation, sendMessage]);

    const hasContent = qaPairs.length > 0 || !!pendingQuestion;
    const lastAnswer = qaPairs[qaPairs.length - 1]?.answer || "";

    return (
        <List
            isLoading={isLoading}
            filtering={false}
            searchText={query}
            onSearchTextChange={setQuery}
            searchBarPlaceholder={hasContent ? "Ask follow-up..." : "Ask AI anything..."}
            isShowingDetail={true}
        >
            <List.Item
                title=""
                icon={{ source: Icon.Stars, tintColor: Color.Purple }}
                detail={
                    <List.Item.Detail
                        markdown={formatAllQA(qaPairs, pendingQuestion || undefined)}
                    />
                }
                actions={
                    <ActionPanel>
                        <ActionPanel.Section>
                            <Action
                                title="Ask AI"
                                icon={Icon.Stars}
                                onAction={handleSubmit}
                            />
                        </ActionPanel.Section>
                        {hasContent && lastAnswer && (
                            <ActionPanel.Section>
                                <Action.Paste
                                    title="Paste Response"
                                    content={lastAnswer}
                                />
                                <Action.CopyToClipboard
                                    title="Copy Response"
                                    content={lastAnswer}
                                    shortcut={{ modifiers: ["cmd"], key: "c" }}
                                />
                                <Action
                                    title="Regenerate"
                                    icon={Icon.ArrowClockwise}
                                    shortcut={{ modifiers: ["cmd"], key: "r" }}
                                    onAction={regenerate}
                                />
                                <Action
                                    title="New Question"
                                    icon={Icon.Plus}
                                    shortcut={{ modifiers: ["cmd"], key: "n" }}
                                    onAction={() => {
                                        setQaPairs([]);
                                        createConversation().then(setConversation);
                                    }}
                                />
                            </ActionPanel.Section>
                        )}
                    </ActionPanel>
                }
            />
        </List>
    );
}
