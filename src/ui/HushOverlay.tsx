/**
 * HushOverlay component (FR4.18, R35, R36, FR11, Tasks 10-16)
 * The Hush ritual as a spirit board: planchette glides to letters, brass-framed spirit window,
 * frame candles, wax-sealed envelopes, status line. Must fit 390×844 without scrolling.
 */

import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { vibrate, ghostVoice, getPlaybackAnalyser } from './sound.js';
import { BoardHeader, Planchette } from './board-motifs.js';
import { FrameCandle, SealedEnvelope } from './hush-components.js';

interface HushOverlayProps {
  onVoice: () => Promise<void>;
  possessed: boolean;
  curseUsed: boolean;
  calm: boolean;
  onCurse?: () => void;
  totalFrames?: number; // frames × 3
  frameStatus?: boolean[]; // array of ok/fail per frame
  messageComplete?: boolean;
  reducedMotion?: boolean;
  sealedBoxes?: Array<{ seat: number; name: string; hex: string }>; // FR12.5
  boxOpened?: boolean; // FR12.5: whether the human's box has been opened
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function HushOverlay({ 
  onVoice, 
  possessed, 
  curseUsed, 
  calm, 
  onCurse,
  totalFrames = 0,
  frameStatus = [],
  messageComplete = false,
  reducedMotion = false,
  sealedBoxes = [],
  boxOpened = false,
}: HushOverlayProps) {
  const { t } = useI18n();
  const [cursing, setCursing] = useState(false);
  const [planchettePos, setPlanchettePos] = useState({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameCount = useRef(0);
  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    vibrate(200);
    sleep(700).then(() => onVoice());
  }, []);

  // Update planchette position when a new frame is decoded
  useEffect(() => {
    const decodedCount = frameStatus.filter(Boolean).length;
    if (decodedCount > lastFrameCount.current && decodedCount > 0) {
      lastFrameCount.current = decodedCount;
      
      // Map frame index to symbol using mod 36 (26 letters + 10 numbers)
      const index = (decodedCount - 1) % 36;
      
      // Calculate target position relative to board container's center
      // Board viewBox is 420×180, with arc positioned using the same layout as BoardHeader
      let x = 0;
      let y = 0;
      
      if (index < 26) {
        // Letter on arc: evenly spaced around arc from left to right
        // Arc is centered at (210, 90 + radius * 0.5), radius = 420 / 2.5 = 168
        const arcRadius = 168;
        const arcCx = 210;
        const arcCy = 90 + arcRadius * 0.5;
        
        // Calculate angle for this letter position on arc (semi-circle from -π to 0)
        const progress = (index + 0.5) / 26;
        const angle = -Math.PI + progress * Math.PI;
        
        // Position on arc
        const arcX = arcCx + Math.cos(angle) * arcRadius;
        const arcY = arcCy + Math.sin(angle) * arcRadius;
        
        // Convert to relative coordinates (board container is centered)
        // BoardHeader width is 300px, viewBox 420 → scale = 300/420 ≈ 0.714
        const scale = 300 / 420;
        x = (arcX - 210) * scale;
        y = (arcY - 90) * scale;
      } else {
        // Number on bottom row
        const numIndex = index - 26;
        const numberStartX = 420 * 0.2; // 84
        const numberEndX = 420 * 0.8;   // 336
        const numberY = 160;
        
        const numX = numberStartX + (numIndex / 9) * (numberEndX - numberStartX);
        
        const scale = 300 / 420;
        x = (numX - 210) * scale;
        y = (numberY - 90) * scale;
      }
      
      setPlanchettePos({ x, y });
    }
  }, [frameStatus]);

  // FR11.1: Draw spectrogram (pale spirit phosphor).
  useEffect(() => {
    const analyser = getPlaybackAnalyser();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    if (calm || reducedMotion || !analyser) {
      // Static mode
      ctx.fillStyle = 'var(--bg-2)';
      ctx.fillRect(0, 0, width, height);
      return;
    }

    // Scrolling spectrogram for ggwave band 1000-7000 Hz, spirit phosphor color
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const sampleRate = 48000;
    const binSize = sampleRate / 2048;
    const lowBin = Math.floor(1000 / binSize);
    const highBin = Math.ceil(7000 / binSize);
    const bandBins = highBin - lowBin;

    const draw = () => {
      analyser.getByteFrequencyData(dataArray);

      // Scroll left by 2px per frame
      const imageData = ctx.getImageData(2, 0, width - 2, height);
      ctx.putImageData(imageData, 0, 0);

      // Clear new column to background
      ctx.fillStyle = '#24170f'; // --bg-2
      ctx.fillRect(width - 2, 0, 2, height);

      // Draw new bar on the right
      const sliceWidth = 2;
      for (let i = 0; i < bandBins; i++) {
        const binIndex = lowBin + i;
        const value = (dataArray[binIndex] ?? 0) / 255;
        const intensity = value * value;
        
        const y = height - ((i / bandBins) * height);
        const barHeight = height / bandBins;

        if (intensity > 0.01) {
          // Spirit phosphor: pale green-blue (#a8dcc8)
          // rgb(168, 220, 200) → scale by intensity
          const r = Math.floor(168 * (0.65 + intensity * 0.35));
          const g = Math.floor(220 * (0.65 + intensity * 0.35));
          const b = Math.floor(200 * (0.65 + intensity * 0.35));
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${intensity * 0.9})`;
        } else {
          ctx.fillStyle = '#24170f';
        }

        ctx.fillRect(width - sliceWidth, y - barHeight, sliceWidth, barHeight);
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [calm, reducedMotion]);

  const handleCurse = async () => {
    if (!onCurse || cursing) return;
    setCursing(true);
    onCurse();

    vibrate(300);

    // Play ghost-like tones (skipped in calm mode)
    if (!calm) {
      for (let i = 0; i < 3; i++) {
        await ghostVoice(16);
        await sleep(100);
      }
    }
  };

  return (
    <div class="layer on hush-overlay" style={{ background: 'var(--bg)' }}>
      <div class="hush-content">
        {/* Title */}
        <h1 class="hush-title">{t.hushTitle}</h1>

        {/* Spirit Board Section (uses composed BoardHeader) */}
        <div class="board-section" ref={boardRef}>
          <BoardHeader width={300} showPlanchette={false} />
          
          {/* Planchette (glides to letters/numbers as frames decode) */}
          <div
            class={`planchette-pointer ${calm || reducedMotion ? 'instant' : ''}`}
            style={{
              transform: `translate(calc(-50% + ${planchettePos.x}px), calc(-50% + ${planchettePos.y}px))`,
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))'
            }}
          >
            <Planchette width={56} height={67} fillColor="rgba(241, 228, 198, 0.9)" strokeColor="var(--brass)" />
          </div>
        </div>

        {/* Spirit Window and Frame Candles (side by side to save space) */}
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', justifyContent: 'center', width: '100%', maxWidth: '360px' }}>
          {/* Spirit Window (brass-framed spectrogram) */}
          <div class="spirit-window">
            <div class="spirit-window-label">Spirit Window</div>
            <canvas
              ref={canvasRef}
              class="spirit-window-canvas"
              width={120}
              height={80}
            />
          </div>

          {/* Frame Candles */}
          {totalFrames > 0 && (
            <div class="frame-candles">
              <div class="frame-candles-label">Frames</div>
              <div class="frame-candles-row">
                {Array.from({ length: totalFrames }, (_, i) => {
                  const lit = frameStatus[i] === true;
                  return (
                    <div key={i} class="frame-candle-item">
                      <FrameCandle lit={lit} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sealed Envelopes (compact grid) */}
        {sealedBoxes.length > 0 && (
          <div class="sealed-envelopes">
            {sealedBoxes.map((box) => {
              const isYours = box.seat === 0;
              const opened = isYours && boxOpened;
              return (
                <SealedEnvelope
                  key={box.seat}
                  name={box.name}
                  hex={box.hex}
                  opened={opened}
                />
              );
            })}
          </div>
        )}

        {/* Status Line */}
        <div class="hush-status-line">
          {messageComplete 
            ? t.hushMessageComplete || 'The message is whole · CRC-32 ✓'
            : cursing 
              ? t.curseSubtitle || 'You have cursed the Ghost\'s voice...'
              : t.hushSubtitle || 'Listening...'
          }
        </div>

        {/* Curse Button (bottom-right, Possessed only) */}
        {possessed && !curseUsed && onCurse && (
          <button class="btn outline curse-btn" onClick={handleCurse} disabled={cursing}>
            {t.curseBtnLabel}
          </button>
        )}
      </div>
    </div>
  );
}
