/**
 * Chat component (FR4.8)
 * Shows last 3-4 messages from bots, player, and Ghost.
 */

import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { tick } from './sound.js';

interface Message {
  kind: 'bot' | 'me' | 'ghost';
  who: string;
  text: string;
}

let addChatFn: ((kind: 'bot' | 'me' | 'ghost', who: string, text: string) => void) | null = null;

export function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    addChatFn = (kind, who, text) => {
      setMessages((prev) => {
        const max = window.innerWidth / window.innerHeight < 0.9 ? 3 : 4;
        const updated = [...prev, { kind, who, text }];
        return updated.slice(-max);
      });
      tick();
    };

    return () => {
      addChatFn = null;
    };
  }, []);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div class="chat" ref={chatRef}>
      {messages.map((msg, i) => (
        <div key={i} class={`msg ${msg.kind}`}>
          {msg.who && <b>{msg.who}: </b>}
          {msg.text}
        </div>
      ))}
    </div>
  );
}

export function addChat(kind: 'bot' | 'me' | 'ghost', who: string, text: string): void {
  if (addChatFn) {
    addChatFn(kind, who, text);
  }
}
