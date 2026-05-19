# Gold Scalper Pro v3 🥇

Full-stack production XAU/USD scalping bot. React frontend only — no backend required for demo mode.

---

## What's Fixed in v3

| Issue | Fix |
|-------|-----|
| MetaAPI not connecting | Tries all 3 regions (London, New York, Vint Hill), clear error messages |
| Wrong demo price (~2345) | Fetches real gold price from Yahoo Finance on startup, refreshes every 30s |
| Bot resets on page refresh | Session auto-saved to localStorage every 5s + on page close |
| No real candlestick chart | Uses `lightweight-charts` (TradingView's open-source library) for real OHLC candles |
| Low accuracy signals | 12-factor engine: Supertrend + Price Trend + EMA + MACD + RSI + Stoch + BB + Williams + CCI + Momentum + Pattern + S/R |
| No trailing stop | ATR-based trailing stop moves SL automatically as trade profits |
| No authentication | Full Login/Register page with localStorage persistence |

---

## Quick Start

```bash
npm install
npm start
# Opens at http://localhost:3000
```

---

## Deploy to Vercel (Custom Domain)

```bash
npm install -g vercel
npm run build
vercel --prod
```

Then in Vercel dashboard → Settings → Domains → Add your custom domain.

## Deploy to Netlify

```bash
npm run build
# Drag the /build folder to app.netlify.com
# OR: netlify deploy --prod --dir=build
```

## Deploy to VPS (nginx)

```bash
npm run build
scp -r build/ user@your-server:/var/www/goldscalper

# nginx config
server {
    listen 80;
    server_name yourdomain.com;
    root /var/www/goldscalper;
    index index.html;
    location / { try_files $uri /index.html; }
    gzip on;
    gzip_types text/plain application/javascript text/css;
}
```

---

## MT5/Exness Live Connection

1. Create account at **https://app.metaapi.cloud**
2. Add MetaTrader Account → Enter your Exness MT5 credentials
3. Wait for account status: **Deployed** (can take 2–5 mins)
4. Copy **API Token** + **Account ID**
5. Enter in bot's **MT5 Connect** tab → Connect

### Troubleshooting MT5 Connection

| Error | Solution |
|-------|----------|
| 401 Unauthorized | Wrong API token — regenerate at metaapi.cloud |
| 404 Not Found | Wrong Account ID — copy from MetaAPI account list |
| Timeout | Account not deployed yet — wait and retry |
| CORS error | Normal in browser — the bot tries multiple regions |

---

## Signal Engine (12 Factors)

| Factor | Weight | Notes |
|--------|--------|-------|
| Supertrend | ±3.5 | Highest weight — ATR-based trend band |
| Price Direction | ±2.5 | Consecutive bar direction (6 bars) |
| EMA 9/21 Cross | ±2.0 | Golden cross / Death cross |
| MACD | ±2.0 | Line + histogram combined |
| RSI (14) | ±1.8 | Oversold <28, Overbought >72 |
| Stochastic | ±1.5 | Extreme levels |
| Bollinger Bands | ±1.5 | Band proximity |
| CCI (20) | ±1.0 | Commodity channel index |
| Williams %R | ±1.0 | Momentum oscillator |
| Price Momentum | ±0.8 | 10-period momentum |
| Candle Pattern | ±0–2.1 | Engulf, Marubozu, 3-candle patterns |
| S/R Levels | ±0.8 | Support/resistance proximity |

Signal fires at **score ≥ 4.5** with **confidence ≥ min_confidence%**.

---

## ⚠ Risk Disclaimer

Trading gold and forex carries substantial risk. Past performance does not guarantee future results. Always start on a demo account. Never risk money you cannot afford to lose.
