import React, { useState, useRef, useEffect } from "react";
import { Send, Loader2, Bot, User as UserIcon, Code2, Copy, Check } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

const URL = import.meta.env.VITE_API_BASE;

const HomePanel: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hello! I'm your Move contract assistant. I can help you write smart contracts on Aptos. What would you like me to create?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      role: "user",
      content: input,
      timestamp: new Date(),
    };

    const userPrompt = input; // Save before clearing
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch(`${URL}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: userPrompt }),
      });

      if (!response.ok) {
        throw new Error("Failed to get response from server");
      }

      const data = await response.json();
      const assistantMessage: Message = {
        role: "assistant",
        content: data.result || "No response received",
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        role: "assistant",
        content: `Error: ${error instanceof Error ? error.message : "Something went wrong"}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Add copy to clipboard function
  const copyToClipboard = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Add this helper function to format code blocks
  const formatMessage = (content: string) => {
    // Split by code blocks (triple backticks)
    const parts = content.split(/(```[\s\S]*?```)/g);

    return parts.map((part, idx) => {
      // Check if it's a code block
      if (part.startsWith("```") && part.endsWith("```")) {
        // Extract language and code
        const match = part.match(/```(\w+)?\n([\s\S]*?)```/);
        const language = match?.[1] || "code";
        const code = match?.[2] || part.slice(3, -3);

        return (
          <div key={idx} className="my-1.5 rounded-md overflow-hidden border border-white/20">
            <div className="flex items-center justify-between px-2 py-1 bg-white/5 border-b border-white/10">
              <div className="flex items-center gap-1.5">
                <Code2 className="w-2.5 h-2.5 text-blue-400" />
                <span className="text-[9px] text-white/60 font-mono uppercase">{language}</span>
              </div>
              <button
                onClick={() => copyToClipboard(code.trim(), idx)}
                className="p-1 hover:bg-white/10 rounded transition-colors"
                title="Copy code"
              >
                {copiedIndex === idx ? (
                  <Check className="w-3 h-3 text-green-400" />
                ) : (
                  <Copy className="w-3 h-3 text-white/60" />
                )}
              </button>
            </div>
            <pre className="p-2 bg-black/30 overflow-x-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
              <code className="text-[9px] font-mono text-white/90 leading-[1.4] block">{code.trim()}</code>
            </pre>
          </div>
        );
      }

      // Regular text
      return part.trim() ? (
        <p key={idx} className="text-[11px] leading-normal whitespace-pre-wrap wrap-break-word">
          {part}
        </p>
      ) : null;
    });
  };

  return (
    <div className="flex flex-col h-full bg-transparent">
      {/* Header */}
      <div className="flex items-center gap-2 p-2.5 border-b border-white/10">
        <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-linear-to-br from-blue-500/20 to-purple-500/20 border border-white/10">
          <Bot className="w-3.5 h-3.5 text-blue-400" />
        </div>
        <div>
          <h2 className="text-xs font-semibold text-white">Move AI Assistant</h2>
          <p className="text-[9px] text-white/60">Powered by MCP & Gemini</p>
        </div>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex gap-1.5 ${message.role === "user" ? "flex-row-reverse" : "flex-row"
              }`}
          >
            {/* Avatar */}
            <div
              className={`shrink-0 w-6 h-6 rounded-md flex items-center justify-center ${message.role === "user"
                  ? "bg-linear-to-br from-green-500/20 to-emerald-500/20 border border-green-400/20"
                  : "bg-linear-to-br from-blue-500/20 to-purple-500/20 border border-blue-400/20"
                }`}
            >
              {message.role === "user" ? (
                <UserIcon className="w-3 h-3 text-green-400" />
              ) : (
                <Bot className="w-3 h-3 text-blue-400" />
              )}
            </div>

            {/* Message Bubble */}
            <div
              className={`flex-1 min-w-0 ${message.role === "user" ? "text-right" : "text-left"
                }`}
            >
              <div
                className={`inline-block w-full p-2 rounded-md ${message.role === "user"
                    ? "bg-linear-to-brrom-green-500/15 to-emerald-500/15 border border-green-400/20 text-white"
                    : "bg-white/5 border border-white/10 text-white/90"
                  }`}
              >
                {message.role === "assistant" ? (
                  <div className="space-y-1">
                    {formatMessage(message.content)}
                  </div>
                ) : (
                  <p className="text-[11px] leading-normal whitespace-pre-wrap wrap-break-word">
                    {message.content}
                  </p>
                )}
              </div>
              <div className="text-[8px] text-white/40 mt-0.5 px-0.5">
                {message.timestamp.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          </div>
        ))}

        {/* Loading Indicator */}
        {isLoading && (
          <div className="flex gap-1.5">
            <div className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center bg-linear-to-br from-blue-500/20 to-purple-500/20 border border-blue-400/20">
              <Bot className="w-3 h-3 text-blue-400" />
            </div>
            <div className="flex items-center gap-1.5 p-2 rounded-md bg-white/5 border border-white/10">
              <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />
              <span className="text-[10px] text-white/60">Generating...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-2.5 border-t border-white/10">
        <form onSubmit={handleSubmit} className="relative">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask me to write a Move contract..."
            disabled={isLoading}
            rows={2}
            className="w-full bg-white/5 border border-white/10 rounded-md px-2.5 py-1.5 pr-9 text-[11px] text-white placeholder-white/40 focus:outline-none focus:ring-1 focus:ring-blue-400/50 focus:border-blue-400/50 resize-none transition-all disabled:opacity-50 disabled:cursor-not-allowed leading-[1.4]"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="absolute right-1.5 bottom-1.5 w-6 h-6 flex items-center justify-center rounded-md bg-linear-to-br from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all hover:shadow-lg hover:shadow-blue-500/30"
          >
            {isLoading ? (
              <Loader2 className="w-3 h-3 text-white animate-spin" />
            ) : (
              <Send className="w-3 h-3 text-white" />
            )}
          </button>
        </form>
        <div className="mt-1 text-[8px] text-white/40 text-center">
          Enter to send • Shift+Enter for new line
        </div>
      </div>
    </div>
  );
};

export default HomePanel;

