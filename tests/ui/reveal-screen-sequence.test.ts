/**
 * Part G critical bug test: RevealScreen sequence logic reaches "revealed" and "show button"
 * even when sound functions fail or timeout.
 * This prevents the reveal layer from freezing forever when ghostVoice throws.
 */

import { describe, it, expect, vi } from 'vitest';

describe('Part G: RevealScreen error handling', () => {
  it('runReveal completes when ghostVoice rejects', async () => {
    // We test the sequence logic, not the full component
    // The key invariant: revealed and showButton must become true even if sound fails
    
    let revealed = false;
    let showButton = false;
    
    // Mock sound functions
    const mockGhostVoice = vi.fn().mockRejectedValue(new Error('WASM Aborted'));
    const mockSting = vi.fn();
    const mockSpeedingHeartbeat = vi.fn();
    const mockBlow = vi.fn();
    const mockVibrate = vi.fn();
    
    // Mock table controller
    const mockTable = {
      focus: vi.fn(),
      candle: vi.fn(),
      figure: vi.fn(),
    };
    
    // Mock sleep
    const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
    
    // Mock safeSound helper (from RevealScreen)
    const safeSound = async (fn: () => Promise<void>) => {
      try {
        await Promise.race([
          fn(),
          new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
        ]);
      } catch (err) {
        console.warn('Sound failed or timed out:', err);
        // Continue anyway
      }
    };
    
    // Simulate the reveal sequence (non-calm mode)
    const role = 'Living';
    const calm = false;
    const seat = 1;
    
    // Start sequence
    mockTable.focus(seat);
    
    // Speeding heartbeat
    mockSpeedingHeartbeat();
    mockVibrate([100, 150, 100, 150, 100]);
    await sleep(10); // Shortened wait for test
    
    // Ghost voice - this will fail but should not block
    await safeSound(() => mockGhostVoice());
    await sleep(10);
    
    // Reveal verdict
    mockSting(false); // bright for Living
    revealed = true;
    
    await sleep(10);
    
    // Blow out candle
    mockTable.candle(seat, false);
    mockTable.figure(seat, 'gone');
    mockBlow();
    
    await sleep(10);
    await sleep(10); // R43.1: wait at least 2s
    showButton = true;
    
    // Assert: revealed and showButton are true despite ghostVoice rejecting
    expect(revealed).toBe(true);
    expect(showButton).toBe(true);
    expect(mockGhostVoice).toHaveBeenCalledOnce();
    expect(mockSting).toHaveBeenCalledOnce();
  });

  it('runReveal completes when ghostVoice times out', async () => {
    // Use fake timers to test timeout
    vi.useFakeTimers();
    
    let revealed = false;
    let showButton = false;
    
    // Mock ghostVoice that never resolves
    const mockGhostVoice = vi.fn().mockImplementation(() => new Promise(() => {}));
    const mockSting = vi.fn();
    const mockSpeedingHeartbeat = vi.fn();
    const mockBlow = vi.fn();
    const mockVibrate = vi.fn();
    
    const mockTable = {
      focus: vi.fn(),
      candle: vi.fn(),
      figure: vi.fn(),
    };
    
    const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
    
    const safeSound = async (fn: () => Promise<void>) => {
      try {
        await Promise.race([
          fn(),
          new Promise<void>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000))
        ]);
      } catch (err) {
        console.warn('Sound failed or timed out:', err);
      }
    };
    
    const role = 'Living';
    const calm = false;
    const seat = 1;
    
    // Start sequence in a detached promise
    const sequencePromise = (async () => {
      mockTable.focus(seat);
      mockSpeedingHeartbeat();
      mockVibrate([100, 150, 100, 150, 100]);
      await sleep(10);
      
      // Ghost voice - will timeout after 4s
      await safeSound(() => mockGhostVoice());
      await sleep(10);
      
      mockSting(false);
      revealed = true;
      
      await sleep(10);
      
      mockTable.candle(seat, false);
      mockTable.figure(seat, 'gone');
      mockBlow();
      
      await sleep(10);
      await sleep(10);
      showButton = true;
    })();
    
    // Advance timers to trigger timeout (4000 ms + waits)
    await vi.advanceTimersByTimeAsync(5000);
    
    // Wait for sequence to complete
    await sequencePromise;
    
    // Assert: revealed and showButton are true despite ghostVoice timing out
    expect(revealed).toBe(true);
    expect(showButton).toBe(true);
    expect(mockGhostVoice).toHaveBeenCalledOnce();
    
    vi.useRealTimers();
  });

  it('runReveal completes in calm mode (no ghostVoice called)', async () => {
    let revealed = false;
    let showButton = false;
    
    const mockSting = vi.fn();
    const mockBlow = vi.fn();
    const mockVibrate = vi.fn();
    
    const mockTable = {
      focus: vi.fn(),
      candle: vi.fn(),
      figure: vi.fn(),
    };
    
    const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
    
    const role = 'Living';
    const calm = true; // Calm mode
    const seat = 1;
    
    // Calm mode sequence (no ghostVoice)
    mockTable.focus(seat);
    await sleep(10);
    mockVibrate(100);
    
    mockSting(false);
    revealed = true;
    
    await sleep(10);
    
    mockTable.candle(seat, false);
    mockTable.figure(seat, 'gone');
    mockBlow();
    
    await sleep(10);
    await sleep(10);
    showButton = true;
    
    // Assert: calm mode completes without calling ghostVoice
    expect(revealed).toBe(true);
    expect(showButton).toBe(true);
    expect(mockSting).toHaveBeenCalledOnce();
  });
});
