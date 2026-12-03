/**
 * HushOverlay components: frame candles and sealed envelopes
 */

import { h } from 'preact';

export function FrameCandle({ lit }: { lit: boolean }) {
  return (
    <svg width="20" height="24" viewBox="0 0 20 24" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="flame-gradient">
          <stop offset="0%" stop-color="#ffb347" />
          <stop offset="100%" stop-color="#ff9933" stop-opacity="0.5" />
        </radialGradient>
      </defs>
      {/* Wax body */}
      <rect x="7" y="10" width="6" height="14" rx="1" fill="#dcc3a8" />
      {/* Flame (only if lit) */}
      {lit && (
        <ellipse cx="10" cy="8" rx="4" ry="6" fill="url(#flame-gradient)" />
      )}
    </svg>
  );
}

export function SealedEnvelope({ name, hex, opened }: { name: string; hex: string; opened: boolean }) {
  return (
    <div class="sealed-envelope" style={{ position: 'relative', width: '90px', height: '70px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
      {/* Name card on top (parchment background) */}
      <div style={{
        background: 'var(--cream)',
        color: '#1a110b',
        font: '600 13px var(--font)',
        padding: '3px 8px',
        borderRadius: '3px',
        border: '1px solid var(--brass)',
        textAlign: 'center',
        width: '100%',
        boxSizing: 'border-box',
        height: '22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        {name}
      </div>
      
      {/* Envelope with wax seal */}
      <svg width="90" height="40" viewBox="0 0 90 40" xmlns="http://www.w3.org/2000/svg" style={{ flexShrink: 0 }}>
        {/* Envelope body */}
        <rect x="2" y="2" width="86" height="36" rx="3" fill="var(--cream)" stroke="var(--brass)" stroke-width="1" />
        
        {/* Flap (top triangle) */}
        <polygon
          points="45,8 15,24 75,24"
          fill="rgba(139, 69, 19, 0.2)"
          stroke="var(--brass)"
          stroke-width="1"
        />
        
        {/* Wax seal centered on flap (intact if closed, broken if opened) */}
        {!opened && (
          <circle cx="45" cy="24" r="7" fill="var(--blood)" stroke="#6b1f1a" stroke-width="1" />
        )}
        {opened && (
          <g>
            {/* Broken seal halves */}
            <path d="M 41,24 Q 38,21 38,24 L 41,27 Z" fill="var(--blood)" />
            <path d="M 49,24 Q 52,21 52,24 L 49,27 Z" fill="var(--blood)" />
          </g>
        )}
      </svg>
      
      {/* Hex bytes in small engraved line at bottom */}
      <div style={{
        font: '400 9px var(--display)',
        color: 'var(--muted)',
        letterSpacing: '0.08em',
        textAlign: 'center',
        opacity: 0.7,
        height: '12px'
      }}>
        {hex}
      </div>
    </div>
  );
}
