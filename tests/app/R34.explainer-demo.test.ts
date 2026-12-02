// Test R34: explainer demo round-trips "boo" and "भूत" through the real modem
import { it, expect } from 'vitest';
import { runDemo } from '../../src/app/explainer-demo.js';
import { GgwaveModem } from '../../src/modem/index.js';

it('R34: explainer demo round-trips "boo" through the real modem', async () => {
  const result = await runDemo('boo', async () =>
    GgwaveModem.create({ sampleRate: 48000, speed: 'normal', volume: 10 })
  );

  expect(result.decoded).toBe('boo');
  expect(result.crc16ok).toBe(true);
  expect(result.crc32ok).toBe(true);
  expect(result.samples.length).toBeGreaterThan(0);
  
  // Check structured frames
  expect(result.frames.length).toBeGreaterThanOrEqual(2);
  expect(result.frames[0]!.label).toBe('manifest');
  expect(result.frames[1]!.label).toBe('data');
  
  // Each frame has salt (2 hex chars), body (hex bytes), and crc16 (2 bytes as hex)
  for (const frame of result.frames) {
    expect(frame.salt).toMatch(/^[0-9a-f]{2}$/);
    expect(frame.body.length).toBeGreaterThan(0);
    expect(frame.body).toMatch(/^[0-9a-f ]+$/);
    expect(frame.crc16).toMatch(/^[0-9a-f]{2} [0-9a-f]{2}$/);
  }
}, 30_000);

it('R34: explainer demo round-trips "भूत" through the real modem', async () => {
  const result = await runDemo('भूत', async () =>
    GgwaveModem.create({ sampleRate: 48000, speed: 'normal', volume: 10 })
  );

  expect(result.decoded).toBe('भूत');
  expect(result.crc16ok).toBe(true);
  expect(result.crc32ok).toBe(true);
  expect(result.samples.length).toBeGreaterThan(0);
  
  // Check structured frames
  expect(result.frames.length).toBeGreaterThanOrEqual(2);
  expect(result.frames[0]!.label).toBe('manifest');
  expect(result.frames[1]!.label).toBe('data');
  
  // Each frame has salt (2 hex chars), body (hex bytes), and crc16 (2 bytes as hex)
  for (const frame of result.frames) {
    expect(frame.salt).toMatch(/^[0-9a-f]{2}$/);
    expect(frame.body.length).toBeGreaterThan(0);
    expect(frame.body).toMatch(/^[0-9a-f ]+$/);
    expect(frame.crc16).toMatch(/^[0-9a-f]{2} [0-9a-f]{2}$/);
  }
}, 30_000);
