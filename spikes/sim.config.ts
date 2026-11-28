// Vitest config for spike simulations only (not part of npm test).
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['spikes/**/*.test.ts'] } });
