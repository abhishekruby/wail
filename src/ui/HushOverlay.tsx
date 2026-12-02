/**
 * HushOverlay component (FR4.18, R35, R36, FR11)
 * The Hush ritual with live spectrogram, frame chips, and Curse button.
 */

import { h } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import { useI18n } from './i18n/use-i18n.js';
import { vibrate, ghostVoice, getPlaybackAnalyser } from './sound.js';
import { CheckIcon, LockIcon, UnlockIcon } from './icons.js';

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
  const [subtitle, setSubtitle] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    vibrate(200);
    setSubtitle(t.hushSubtitle);
    sleep(700).then(() => onVoice());
  }, []);

  // FR11.1: Draw spectrogram or static progress bar.
  useEffect(() => {
    const analyser = getPlaybackAnalyser();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    if (calm || reducedMotion || !analyser) {
      // Static progress bar mode (calm mode or no analyser).
      ctx.fillStyle = '#050605';
      ctx.fillRect(0, 0, width, height);
      return;
    }

    // Scrolling spectrogram for ggwave band 1000-7000 Hz.
    // Task 32-33 fix 3: fftSize = 2048, so frequencyBinCount = 1024 bins.
    // Assuming sampleRate = 48000, each bin = 48000 / 2048 = 23.4375 Hz.
    // 1000 Hz ≈ bin 43, 7000 Hz ≈ bin 299. Use bins 43..299 (256 bins).
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const sampleRate = 48000; // SAMPLE_RATE from controller
    const binSize = sampleRate / 2048; // 23.4375 Hz per bin
    const lowBin = Math.floor(1000 / binSize); // bin 43
    const highBin = Math.ceil(7000 / binSize); // bin 299
    const bandBins = highBin - lowBin; // about 256 bins

    const draw = () => {
      analyser.getByteFrequencyData(dataArray);

      // Scroll left by 2px.
      const imageData = ctx.getImageData(2, 0, width - 2, height);
      ctx.putImageData(imageData, 0, 0);

      // Clear new column to background.
      ctx.fillStyle = '#050605';
      ctx.fillRect(width - 2, 0, 2, height);

      // Draw new bar on the right, low frequencies at bottom.
      const sliceWidth = 2;
      for (let i = 0; i < bandBins; i++) {
        const binIndex = lowBin + i;
        const value = (dataArray[binIndex] ?? 0) / 255;
        const intensity = value * value; // square for emphasis
        
        // y position: low frequency (bin 43) at bottom, high frequency (bin 299) at top.
        const y = height - ((i / bandBins) * height);
        const barHeight = height / bandBins;

        if (intensity > 0.01) {
          // Green phosphor glow: map intensity to brightness and slight saturation.
          const brightness = Math.floor(124 + intensity * 131); // 124..255
          ctx.fillStyle = `rgba(${Math.floor(brightness * 0.5)}, ${brightness}, ${Math.floor(brightness * 0.6)}, ${intensity * 0.9})`;
        } else {
          ctx.fillStyle = 'rgba(5, 6, 5, 1)';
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

    // FR9.3: Curse feedback
    // 1. Vibrate
    vibrate(300);

    // 2. Change subtitle
    setSubtitle(t.curseSubtitle);

    // 3. Glitch effect (skipped in calm mode)
    // Play ghost-like tones
    if (!calm) {
      for (let i = 0; i < 3; i++) {
        await ghostVoice(16);
        await sleep(100);
      }
    }
  };

  return (
    <div class={`layer on dim hush-overlay ${cursing && !calm ? 'glitch' : ''}`}>
      <div class="hush-content">
        <h1>{t.hushTitle}</h1>

        {/* FR11.1: Spectrogram canvas */}
        <canvas
          ref={canvasRef}
          class="hush-spectrogram"
          width={300}
          height={120}
        />

        <p>{subtitle}</p>

        {/* FR11.2: Frame chips */}
        {totalFrames > 0 && (
          <div class="hush-frames">
            {Array.from({ length: totalFrames }, (_, i) => {
              const status = frameStatus[i];
              const chipClass = status === true ? 'ok' : status === false ? 'fail' : '';
              return (
                <div key={i} class={`hush-frame-chip ${chipClass}`} />
              );
            })}
          </div>
        )}

        {/* FR12.5: Sealed boxes display */}
        {sealedBoxes.length > 0 && (
          <div class="hush-sealed-boxes">
            {sealedBoxes.map((box) => {
              const isYours = box.seat === 0;
              const opened = isYours && boxOpened;
              return (
                <div key={box.seat} class={`sealed-box ${opened ? 'opened' : ''}`}>
                  <div class="box-name">{box.name}</div>
                  <div class="box-hex">{box.hex}</div>
                  <div class="box-status">
                    {opened ? (
                      <>
                        <UnlockIcon size={14} />
                        <span class="opened-text">{t.sealedBoxOpenedWithKey}</span>
                      </>
                    ) : (
                      <>
                        <LockIcon size={14} />
                        <span class="locked-text">
                          {isYours ? t.sealedBoxYourClue : t.sealedBoxOnlyName(box.name)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* FR11.4: Message complete feedback */}
        {messageComplete && (
          <div class="hush-status">
            <CheckIcon size={18} /> {t.hushMessageComplete}
          </div>
        )}

        {possessed && !curseUsed && onCurse && (
          <button class="btn curse-btn" onClick={handleCurse} disabled={cursing}>
            {t.curseBtnLabel}
          </button>
        )}
      </div>
    </div>
  );
}
