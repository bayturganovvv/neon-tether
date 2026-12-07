/**
 * @fileoverview Entry point for NEON TETHER: initializes game & registers offline PWA worker.
 */

import './style.css';
import { Game } from './core/Game.js';

const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('gameCanvas'));
if (canvas) {
  new Game(canvas);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}
