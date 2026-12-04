import '@fontsource/kanit/400.css';
import '@fontsource/kanit/600.css';
import '@fontsource/sarabun/400.css';
import '@fontsource/sarabun/700.css';
import './ui/styles.css';
import { Game } from './core/Game';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const game = new Game(canvas);
(window as any).__pq = game;
document.fonts?.ready.then(() => game.boot()) ?? game.boot();

// PWA: แคชไฟล์ไว้เล่นต่อได้แม้เน็ตหลุด
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !import.meta.env.DEV) {
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { }));
}
