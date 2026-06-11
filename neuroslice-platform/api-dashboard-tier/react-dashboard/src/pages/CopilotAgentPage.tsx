import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Bot, RotateCcw, Send, Sparkles, User } from "lucide-react";
import axios from "axios";

import { agentApi, type CopilotQueryResponse } from "@/api/agentApi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { usePageTitle } from "@/hooks/usePageTitle";

/* ─── colour tokens matching ORION HTML spec ─── */
const C_PRIMARY   = "#E5C38E";
const C_SECONDARY = "#AACBE5";
const C_SURFACE   = "rgba(36,31,27,0.72)";
const C_BORDER    = "rgba(255,255,255,0.06)";
const C_MUTED     = "#998F82";
const C_INK       = "#EBE0DA";

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  createdAt: number;
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sessionStorageKey(userId: number | undefined): string {
  const seed = userId ?? "anon";
  return `copilotSessionId:${seed}`;
}

function buildSessionId(userId: number | undefined, forceNew = false): string {
  const seed = userId ?? "anon";
  const key = sessionStorageKey(userId);
  let cached = forceNew ? null : sessionStorage.getItem(key);
  if (!cached) {
    cached = `dashboard-${seed}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(key, cached);
  }
  return cached;
}

function welcomeMessage(): ChatMessage {
  return {
    id: "welcome",
    role: "assistant",
    content:
      "Hello, I am the NeuroSlice Copilot. Ask me for a slice status, a KPI investigation, or a summary of recent anomalies.",
    createdAt: Date.now(),
  };
}

function extractErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data;
    if (detail && typeof detail === "object") {
      const inner = (detail as { detail?: unknown }).detail;
      if (inner && typeof inner === "object") {
        const innerMessage = (inner as { message?: string }).message;
        if (typeof innerMessage === "string" && innerMessage.trim()) {
          return innerMessage;
        }
      }
      const maybeMessage = (detail as { message?: string }).message;
      if (typeof maybeMessage === "string" && maybeMessage.trim()) {
        return maybeMessage;
      }
    }
    if (error.message) {
      return error.message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Unexpected copilot service error.";
}

export function CopilotAgentPage() {
  usePageTitle("Copilot Agent");

  const { user } = useAuth();
  const userId = user?.id;
  const [sessionId, setSessionId] = useState(() => buildSessionId(userId));
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [welcomeMessage()]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSessionId(buildSessionId(userId));
  }, [userId]);

  const mutation = useMutation<CopilotQueryResponse, unknown, string>({
    mutationFn: async (query) => agentApi.askCopilot({ session_id: sessionId, query }),
    onSuccess: (data) => {
      setMessages((current) => [
        ...current,
        {
          id: generateId(),
          role: "assistant",
          content: data.answer || "(empty response)",
          createdAt: Date.now(),
        },
      ]);
    },
    onError: (error) => {
      setMessages((current) => [
        ...current,
        {
          id: generateId(),
          role: "error",
          content: extractErrorMessage(error),
          createdAt: Date.now(),
        },
      ]);
    },
  });

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [messages, mutation.isPending]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || mutation.isPending) {
      return;
    }
    setMessages((current) => [
      ...current,
      { id: generateId(), role: "user", content: trimmed, createdAt: Date.now() },
    ]);
    setDraft("");
    mutation.mutate(trimmed);
  };

  const handleResetConversation = () => {
    if (mutation.isPending) {
      return;
    }
    setSessionId(buildSessionId(userId, true));
    setMessages([welcomeMessage()]);
  };

  return (
    <div className="space-y-8">
      {/* ── Header ── */}
      <div
        className="flex flex-col gap-4 border-b pb-6 md:flex-row md:items-end md:justify-between"
        style={{ borderColor: C_BORDER }}
      >
        <div>
          <p className="text-[11px] uppercase tracking-[0.28em]" style={{ color: C_SECONDARY }}>
            Agentic AI
          </p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight" style={{ color: C_PRIMARY }}>
            Copilot Agent
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: C_MUTED }}>
            NOC conversational assistant. The copilot queries InfluxDB telemetry, Redis live state, and AIOps outputs
            before answering. Conversation memory is tied to your session.
          </p>
        </div>
        <span
          className="flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium self-start"
          style={{ borderColor: "rgba(229,195,142,0.3)", background: "rgba(229,195,142,0.08)", color: "#fde68a" }}
        >
          <Bot size={12} />
          AI Copilot Active
        </span>
      </div>

      {/* ── Chat window ── */}
      <div
        className="relative overflow-hidden rounded-2xl border flex h-[640px] flex-col"
        style={{ background: C_SURFACE, borderColor: C_BORDER }}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />

        {/* Messages scroll area */}
        <div ref={scrollRef} className="flex-1 space-y-4 overflow-auto p-6">
          {messages.map((message) => (
            <ChatBubble key={message.id} message={message} />
          ))}
          {mutation.isPending ? (
            <ChatBubble
              message={{
                id: "pending",
                role: "assistant",
                content: "Analysis in progress… (Influx + Redis + Ollama query)",
                createdAt: Date.now(),
              }}
              pulsing
            />
          ) : null}
        </div>

        {/* Input bar */}
        <form
          className="border-t p-4"
          style={{ borderColor: C_BORDER }}
          onSubmit={handleSubmit}
        >
          <div className="flex items-end gap-3">
            <Input
              placeholder="Ask a question (e.g., status of slice-embb-01-02 over 30 min)"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              disabled={mutation.isPending}
              autoComplete="off"
            />
            <Button type="button" variant="ghost" disabled={mutation.isPending} onClick={handleResetConversation}>
              <RotateCcw size={16} />
              New Session
            </Button>
            <Button type="submit" disabled={mutation.isPending || draft.trim().length === 0}>
              <Send size={16} />
              Send
            </Button>
          </div>
          <p className="mt-2 text-xs" style={{ color: C_MUTED }}>
            Session: <span className="font-mono" style={{ color: C_INK }}>{sessionId}</span>
          </p>
        </form>
      </div>
    </div>
  );
}

function ChatBubble({ message, pulsing }: { message: ChatMessage; pulsing?: boolean }) {
  const isUser = message.role === "user";
  const isError = message.role === "error";

  const wrapperAlign = isUser ? "justify-end" : "justify-start";
  const Icon = isUser ? User : isError ? Sparkles : Bot;

  const bubbleStyle = isUser
    ? { background: "#E5C38E", color: "#0D0906" }
    : isError
      ? { border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", color: "#fca5a5" }
      : { border: `1px solid ${C_BORDER}`, background: "rgba(255,255,255,0.03)", color: C_INK };

  const iconStyle = isUser
    ? { background: "rgba(229,195,142,0.8)", color: "#0D0906" }
    : { background: "rgba(229,195,142,0.08)", color: "#E5C38E" };

  return (
    <div className={`flex ${wrapperAlign}`}>
      <div className={`flex max-w-[85%] gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl"
          style={iconStyle}
        >
          <Icon size={16} />
        </div>
        <div
          className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${pulsing ? "animate-pulse" : ""}`}
          style={bubbleStyle}
        >
          {message.content}
        </div>
      </div>
    </div>
  );
}
