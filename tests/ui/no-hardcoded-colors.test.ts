import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

/**
 * Task 31: Grep test for hardcoded colors
 * Verify that CSS files in src/ui/ only use CSS tokens (var(--...)) and not hardcoded hex colors
 */

describe('No hardcoded colors in CSS files', () => {
  it('should not contain hardcoded hex colors in src/ui/ CSS files', () => {
    const uiDir = join(process.cwd(), 'src/ui');
    const cssFiles = findCSSFiles(uiDir);
    
    const violations: Array<{ file: string; line: number; content: string }> = [];
    
    for (const file of cssFiles) {
      const content = readFileSync(file, 'utf-8');
      const lines = content.split('\n');
      
      lines.forEach((line, index) => {
        // Match patterns like "color: #abc" or "background: #123456"
        // but allow var(--...) and rgba(...) patterns
        const hexColorPattern = /:\s*#[0-9a-fA-F]{3,8}\b/;
        
        if (hexColorPattern.test(line)) {
          // Exclude lines that are part of CSS token definitions (in :root or --variables)
          const isTokenDefinition = line.trim().startsWith('--') || line.includes('--') && line.includes(':');
          
          if (!isTokenDefinition) {
            violations.push({
              file: file.replace(process.cwd() + '/', ''),
              line: index + 1,
              content: line.trim()
            });
          }
        }
      });
    }
    
    if (violations.length > 0) {
      const message = violations
        .map(v => `${v.file}:${v.line} → ${v.content}`)
        .join('\n');
      
      expect.fail(`Found ${violations.length} hardcoded hex color(s):\n${message}\n\nUse CSS tokens (var(--...)) instead.`);
    }
    
    expect(violations.length).toBe(0);
  });
});

/**
 * Recursively find all .css files in a directory
 */
function findCSSFiles(dir: string): string[] {
  const files: string[] = [];
  const entries = readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    
    if (entry.isDirectory()) {
      files.push(...findCSSFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.css')) {
      files.push(fullPath);
    }
  }
  
  return files;
}
