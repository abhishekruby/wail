/**
 * StatusLine component (FR4.6)
 * Shows temporary status messages.
 */

import { h } from 'preact';
import { useState, useEffect } from 'preact/hooks';

let showStatusFn: ((text: string, duration?: number) => void) | null = null;

export function StatusLine() {
  const [text, setText] = useState('');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    showStatusFn = (newText: string, duration = 3000) => {
      setText(newText);
      setVisible(true);

      setTimeout(() => {
        setVisible(false);
      }, duration);
    };

    return () => {
      showStatusFn = null;
    };
  }, []);

  return <div class={`status ${visible ? 'on' : ''}`}>{text}</div>;
}

export function showStatus(text: string, duration = 3000): void {
  if (showStatusFn) {
    showStatusFn(text, duration);
  }
}
