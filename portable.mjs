// Make a local, double-clickable copy from the Vite production build.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const read = name => readFileSync(join('dist', name), 'utf8');
const font = readFileSync('dist/manrope.woff2').toString('base64');
const html = read('index.html')
  .replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, name) => {
    const css = read(name).replace(/url\(["']?[^)]*manrope\.woff2["']?\)/g, `url(data:font/woff2;base64,${font})`);
    return `<style>${css}</style>`;
  })
  .replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, name) =>
    `<script type="module">${read(name).replace(/<\/script/gi, '<\\/script')}</script>`);
if (!html.includes('<style>') || !html.includes('<script type="module">')) throw Error('Unexpected Vite output');
writeFileSync('NOVA-Studio.html', html);
