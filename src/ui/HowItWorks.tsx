import { useState, useRef, useEffect } from 'preact/hooks';
import { h } from 'preact';
import { useI18n } from './i18n/use-i18n';
import { PackageIcon, CheckIcon, RepeatIcon, LockIcon, SignalIcon } from './icons';
import { runDemo, type DemoResult } from '../app/explainer-demo.js';
import { GgwaveModem } from '../modem/index.js';
import { loadSettings } from './settings.js';

type Screen = 'title' | 'howto' | 'settings' | 'friends' | 'alone' | 'explainer' | 'ghost' | 'player';

const cardIcons = [PackageIcon, CheckIcon, RepeatIcon, LockIcon, SignalIcon];

export function HowItWorks({ navigate }: { navigate: (s: Screen) => void }) {
  const { t, lang } = useI18n();
  const [index, setIndex] = useState(0);
  const [demoResult, setDemoResult] = useState<DemoResult | null>(null);
  const [demoRunning, setDemoRunning] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const card = t.explainerCards[index]!;
  const Icon = cardIcons[index]!;
  const isLast = index === t.explainerCards.length - 1;

  // Load sound setting
  const settings = loadSettings(
    (k: string) => (typeof window !== 'undefined' ? localStorage.getItem(k) : null),
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const handleNext = () => {
    if (isLast) {
      navigate('title');
    } else {
      setIndex(index + 1);
    }
  };

  const handleDemo = async () => {
    if (demoRunning) return;
    setDemoRunning(true);
    setDemoResult(null);

    // Cancel any existing animation
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    try {
      const word = lang === 'hi' ? 'भूत' : 'boo';
      const result = await runDemo(word, async () =>
        GgwaveModem.create({ sampleRate: 48000, speed: 'normal', volume: 10 })
      );
      setDemoResult(result);

      // Draw waveform immediately after getting result
      requestAnimationFrame(() => {
        drawWaveform(result.samples);

        // Play audio with playhead if sound is on and calm mode is off
        if (settings.sound && !settings.calm) {
          playAudioWithPlayhead(result.samples, result.sampleRate);
        }
      });
    } catch (err) {
      console.error('Demo failed:', err);
    } finally {
      setDemoRunning(false);
    }
  };

  const drawWaveform = (samples: Float32Array, playheadPos?: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(Math.min(canvas.parentElement.clientWidth, 360));
    const height = 96; // Fixed height from CSS

    const newCanvasWidth = width * dpr;
    const newCanvasHeight = height * dpr;

    // Only update canvas dimensions if they differ
    if (canvas.width !== newCanvasWidth || canvas.height !== newCanvasHeight) {
      canvas.width = newCanvasWidth;
      canvas.height = newCanvasHeight;
    }

    // Use setTransform instead of scale to avoid accumulation
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const samplesPerPixel = Math.ceil(samples.length / width);

    // Clear with panel background
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim();
    ctx.fillRect(0, 0, width, height);

    // Draw waveform using min/max per pixel column - now with spirit color
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--spirit').trim();
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = 0; x < width; x++) {
      const start = x * samplesPerPixel;
      const end = Math.min(start + samplesPerPixel, samples.length);
      let min = 1;
      let max = -1;

      for (let i = start; i < end; i++) {
        const sample = samples[i]!;
        if (sample < min) min = sample;
        if (sample > max) max = sample;
      }

      const yMin = ((1 - min) * 0.5) * height;
      const yMax = ((1 - max) * 0.5) * height;

      ctx.moveTo(x, yMin);
      ctx.lineTo(x, yMax);
    }

    ctx.stroke();

    // Draw playhead if position is provided
    if (playheadPos !== undefined) {
      const candleColor = getComputedStyle(document.documentElement).getPropertyValue('--candle').trim();
      ctx.strokeStyle = candleColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playheadPos, 0);
      ctx.lineTo(playheadPos, height);
      ctx.stroke();
    }
  };

  const playAudioWithPlayhead = async (samples: Float32Array, sampleRate: number) => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext({ sampleRate });
    }

    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(new Float32Array(samples), 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    
    const startTime = ctx.currentTime;
    const duration = samples.length / sampleRate;
    
    source.start();

    // Animate playhead
    const animate = () => {
      const elapsed = ctx.currentTime - startTime;
      if (elapsed >= duration) {
        // Final redraw without playhead
        drawWaveform(samples);
        rafRef.current = null;
        return;
      }

      const canvas = canvasRef.current;
      if (canvas && canvas.parentElement) {
        const width = Math.round(Math.min(canvas.parentElement.clientWidth, 360));
        const playheadPos = (elapsed / duration) * width;
        drawWaveform(samples, playheadPos);
      }

      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  // Clean up audio context and animation on unmount
  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  return (
    <div class="dim">
      <button class="btn small-btn skip outline" onClick={() => navigate('title')}>
        {t.skip}
      </button>

      <div class="slide parchment-card">
        <div class="icon">{h(Icon, { size: 72 })}</div>
        <h2>{card.title}</h2>
        <p>{card.text}</p>

        {index === 0 && (
          <div class="demo-section">
            <button
              class="btn small-btn"
              onClick={handleDemo}
              disabled={demoRunning}
            >
              {demoRunning ? '...' : t.hearTheGhost}
            </button>

            {demoResult && (
              <>
                <canvas
                  ref={canvasRef}
                  class="waveform brass-framed"
                />

                <div class="frame-list">
                  {demoResult.frames.map((frame, i) => (
                    <div key={i} class="frame-item">
                      <div class="frame-label">
                        {t.explainerFramePrefix} {i + 1} · {frame.label === 'manifest' ? t.explainerFrameManifest : t.explainerFrameData}
                      </div>
                      <div class="frame-bytes">
                        <span class="frame-salt">{frame.salt}</span>
                        {' '}
                        {frame.body.split(' ').map((byte, j) => (
                          <span key={j} class="frame-body">{byte} </span>
                        ))}
                        {frame.crc16.split(' ').map((byte, j) => (
                          <span key={j} class="frame-crc">{byte}{j === 0 ? ' ' : ''}</span>
                        ))}
                      </div>
                      <div class="frame-legend">
                        <span class="frame-salt">{lang === 'hi' ? 'साल्ट' : 'salt'}</span>
                        {' · '}
                        <span class="frame-body">{lang === 'hi' ? 'बॉडी' : 'body'}</span>
                        {' · '}
                        <span class="frame-crc">CRC-16</span>
                      </div>
                    </div>
                  ))}
                </div>

                {demoResult.decoded && (
                  <div class="decoded-result">
                    {t.explainerDecoded} {demoResult.decoded} ✓
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div class="dots">
          {t.explainerCards.map((_, i) => (
            <i key={i} class={i === index ? 'on' : ''} />
          ))}
        </div>

        <div class="row">
          {index > 0 && (
            <button class="btn small-btn outline" onClick={() => setIndex(index - 1)}>
              {t.back}
            </button>
          )}
          <button class="btn" onClick={handleNext}>
            {isLast ? t.gotIt : t.next}
          </button>
        </div>
      </div>
    </div>
  );
}
