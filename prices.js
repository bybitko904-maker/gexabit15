'use strict';
const db = require('./db');

const TTL = 15000, TICK = 8000;
const cache = new Map();
let at = 0, timer = null;

const BASE = 'https://api.binance.com/api/v3/ticker/price';
const COINS = ['BTC', 'ETH', 'SOL', 'LTC', 'DOT', 'THETA', 'BNB', 'XRP', 'ADA', 'DOGE', 'TRX', 'TON'];

async function tick() {
  const syms = COINS.map((c) => c + 'USDT');
  try {
    const r = await fetch(BASE + '?symbols=' + encodeURIComponent(JSON.stringify(syms)), { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return;
    const arr = await r.json();
    if (!Array.isArray(arr)) return;
    for (const x of arr) {
      const p = Number(x.price);
      if (p > 0) cache.set(x.symbol, p);
    }
    at = Date.now();
  } catch (e) {}
}

function fresh() { return at > 0 && Date.now() - at < TTL; }

function price(sym) {
  const s = String(sym || '').toUpperCase();
  const d = db.get();
  const ov = (d.prices || {})[s];
  if (ov > 0) return ov;
  const base = cache.get(s);
  if (!base) return 0;
  const sh = (d.shift || {})[s];
  if (!sh) return base;
  const k = Math.min(1, Math.max(0, (Date.now() - (sh.at || 0)) / (sh.sec * 1000)));
  return base * (1 + (sh.pct / 100) * k);
}

function start() {
  if (timer) return;
  tick();
  timer = setInterval(tick, TICK);
  timer.unref();
}

module.exports = { price, fresh, start };