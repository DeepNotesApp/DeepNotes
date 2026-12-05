// The PWA must stay installable, and its service worker must stay harmless:
// the app is end-to-end encrypted and realtime, so nothing but the offline
// page may ever be cached or answered by it.
import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '..');
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

const manifest = JSON.parse(read('public/manifest.webmanifest'));

describe('pwa', () => {
  it('has an installable manifest with icons that exist', () => {
    expect(manifest.name).toBeTruthy();
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url.startsWith('/')).toBe(true);

    const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');
    expect(
      manifest.icons.some(
        (icon: { purpose: string }) => icon.purpose === 'maskable',
      ),
    ).toBe(true);

    for (const icon of manifest.icons) {
      expect(existsSync(path.join(root, 'public', icon.src))).toBe(true);
    }
  });

  it('is linked with absolute paths, since pages are served at any depth', () => {
    const html = read('index.html');

    expect(html).toMatch(/rel="manifest"\s+href="\/manifest\.webmanifest"/);
    expect(html).toMatch(/rel="apple-touch-icon"\s+href="\/icons\//);
  });

  it('has an offline page that is not indexed', () => {
    expect(read('public/offline.html')).toContain('noindex');
  });

  it('only ever answers same-origin page navigations, and caches only the offline page', () => {
    const sw = read('public/sw.js');

    expect(sw).toContain("request.mode !== 'navigate'");
    expect(sw).toContain('origin !== self.location.origin');
    expect(sw).not.toMatch(/cache\.(add|addAll)\(|\.put\((?!OFFLINE_URL)/);
    expect(sw.match(/\.put\(/g)).toHaveLength(1);
  });

  it('serves the worker and manifest uncached, from the scope root', () => {
    const headers = read('public/_headers');

    expect(headers).toMatch(/\/sw\.js\n\s+Cache-Control: no-cache/);
    expect(headers).toMatch(
      /\/manifest\.webmanifest\n\s+Cache-Control: no-cache/,
    );
    expect(existsSync(path.join(root, 'public/sw.js'))).toBe(true);
  });
});
