import { useState, useCallback, useRef, useEffect } from 'react';
import { streamChat } from '../services/ai';

/**
 * Manages a streaming AI conversation thread.
 *
 * @param {string} systemPrompt  - The system prompt (updates automatically when profile changes)
 * @returns {{ messages, send, streaming, clearMessages }}
 *
 * messages:  [{id, sender:'user'|'system', text}]  — for display
 * send:      async (userText) => void
 * streaming: boolean — true while the AI is currently typing
 * clearMessages: () => void
 */
export function useAIChat(systemPrompt) {
  const [messages,  setMessages]  = useState([]);
  const [streaming, setStreaming] = useState(false);

  // Always-current ref so send() never captures a stale prompt
  const promptRef  = useRef(systemPrompt);
  const abortRef   = useRef(null);

  useEffect(() => { promptRef.current = systemPrompt; }, [systemPrompt]);

  const send = useCallback(async (userText) => {
    if (!userText?.trim() || streaming) return;

    const userMsg  = { id: Date.now(),     sender: 'user',   text: userText };
    const aiMsgId  = Date.now() + 1;
    const aiMsg    = { id: aiMsgId,        sender: 'system', text: '' };

    // Snapshot conversation before mutation — used for API history
    setMessages(prev => {
      const history = prev;

      // Build OpenAI-format array
      const apiMessages = [
        { role: 'system', content: promptRef.current },
        ...history.map(m => ({
          role:    m.sender === 'user' ? 'user' : 'assistant',
          content: m.text,
        })),
        { role: 'user', content: userText },
      ];

      // Kick off the stream (async, outside setState)
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setStreaming(true);

      streamChat(
        apiMessages,
        (chunk) => setMessages(cur =>
          cur.map(m => m.id === aiMsgId ? { ...m, text: m.text + chunk } : m)
        ),
        () => setStreaming(false),
        controller.signal,
      ).catch(() => setStreaming(false));

      return [...prev, userMsg, aiMsg];
    });
  }, [streaming]); // 'messages' captured via setState callback — no stale closure

  const clearMessages = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setStreaming(false);
  }, []);

  return { messages, send, streaming, clearMessages };
}
