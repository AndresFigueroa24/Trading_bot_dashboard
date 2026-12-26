# Trading Bot Dashboard

A real-time dashboard for a family of stock trading bots, built with **React + Vite** and fed by **Supabase**. The bots run as **n8n** workflows. They poll market data every 5 minutes, decide what to buy and sell, and write every position and trade to Supabase. The dashboard updates the moment a trade happens.

All performance is shown **in percentages only**, as if every buy were the same size. No account balances or dollar amounts are displayed.

![Dashboard screenshot](docs/dashboard.png)

<sub>Screenshot taken in demo mode with generated sample data.</sub>

---

## Features

- **Bot selector**: switch between bots (V3, V4, V5, V6…). The choice is kept in the URL (`?bot=v5`) and in local storage.
- **KPI tiles**: average % per day, week and month, how many periods were positive, and an estimated annual %.
- **Performance chart**: % return by day, week or month, with a dashed line for the average.
- **Open positions** with their live % change.
- **Closed trades** with entry, exit, holding time and final %.
- **Order log** of every buy and sell, with a Buys/Sells filter and symbol search.
- **Real-time updates** through Supabase Realtime, plus a 15-minute fallback refresh and a refresh whenever the tab regains focus.
- **Demo mode**: with no configuration, the app runs on generated sample data.
- Dark theme by default, following the AFY Labs brand guidelines.

## Architecture

```
┌──────────────┐   every 5 min   ┌──────────────────────┐   writes    ┌────────────┐  realtime  ┌───────────┐
│ Market data  │ ──────────────▶ │  n8n workflows       │ ──────────▶ │  Supabase  │ ─────────▶ │ Dashboard │
│ Alpaca /     │                 │  (one per strategy,  │             │  Postgres  │            │ (Vercel)  │
│ Twelve Data  │                 │   V4–V6 share one    │             │            │            │           │
└──────────────┘                 │   price request)     │             └────────────┘            └───────────┘
                                 └──────────────────────┘
```

- **n8n** runs the trading rules and writes with Supabase's secret key, which is stored only in n8n.
- **Supabase** stores the data. Row Level Security allows public read-only access to the bot tables, and only the service role can write.
- **Dashboard** reads with the publishable key, which is safe in the browser, and subscribes to changes on `bot_positions`, `bot_trades` and `bot_quotes`.

### Data model

| Table | Contents |
|---|---|
| `bots` | `id`, `name`, `description`, `sort` (drives the bot selector) |
| `bot_positions` | open positions per bot: `bot`, `symbol`, `buy_price`, `buy_time`, `buy_reason`, `peak_price`… (unique on `bot, symbol`) |
| `bot_trades` | closed trades: buy/sell price and time, `sell_reason`, `pct`, `duration_min` (unique on `bot, symbol, buy_time`) |
| `bot_quotes` | latest quote per symbol, shared by all bots |
| `bot_watchlist` | symbols each bot monitors |

## The bots

| Bot | Data | Strategy | Orders |
|---|---|---|---|
| **V3** | Twelve Data | Buys dips: day ≤ +1% and ≤ −2% from the open or ≤ −2.5% from the high. Sells at +2% or −5%. | Alpaca **paper** trading |
| **V4** | Alpaca (IEX) | V3's rules on 43 tech stocks, plus a 2-business-day holding limit. | Simulated |
| **V5** | Alpaca (IEX) | Dip buying with filters: QQQ above −1% on the day, 9:45–15:00 NY window, bounce ≥ 0.3% off the low, max 3 buys per round and 5 open. Exits: +2%, −3%, trailing stop, 2-day limit. | Simulated |
| **V6** | Alpaca (IEX) | Gap-and-go: opens ≥ 2% above the prior close and holds above the open and the first-30-minute high (10:00–11:30 NY). Exits: +3%, −2%, trailing stop, and always flat by the close. | Simulated |

### Backtesting

The rules were backtested on 5-minute bars for 43 stocks + QQQ, with a 0.1% round-trip cost per trade. Variants were selected on Sep–Dec 2026 and then checked on Jul–Sep 2026, which was not used for selection. Most dip-buying variants lost money in both periods. The gap-and-go rule (V6) was the only variant that was positive in both, so it now runs as a simulated bot before any real money is considered.

> This project is for learning and experimentation. Nothing here is financial advice, and past backtest results do not predict future returns.

## How the percentages are calculated

Every buy is assumed to be the same size:

- **Trade %** = change between buy and sell price, after fees when they are known.
- **Day / week / month %** = the **sum** of the % of trades closed in that period. This equals the period's profit divided by the size of one buy. For example, trades of +1%, −0.5% and +0.8% on one day add up to +1.3%.
- **Average daily %** = the mean over all trading days. Weekly and monthly averages work the same way.
- **Annual %** = average monthly % × 12, labelled as an estimate until a full year of data exists.

The logic lives in [`src/lib/metrics.js`](src/lib/metrics.js).

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint     # oxlint
```

With no environment variables, the app starts in **demo mode** with sample data.

### Connect Supabase

Create `.env.local` in the project root:

```env
VITE_SUPABASE_URL=https://<your-project>.supabase.co
VITE_SUPABASE_KEY=sb_publishable_...    # publishable key only, never the secret key
VITE_REFRESH_SECONDS=900                # fallback refresh; realtime handles the rest
```

### Other data sources

All data loading goes through [`src/data/source.js`](src/data/source.js). Besides Supabase, it supports:

- `VITE_N8N_URL`: an n8n webhook returning `{ open, closed, quotes }` (see `n8n/StockAgentV3-dashboard.json`).
- `VITE_TRADES_URL`: a JSON or CSV list of trades with `symbol, entryTime, entryPrice, exitTime, exitPrice` (open trades have no exit). See `public/trades.example.json`.
- `VITE_QUOTES_URL`: optional live prices, `GET <url>?symbols=AAPL,MSFT` → `{ "AAPL": 191.23 }`.

### Deploy to Vercel

Import the repository in Vercel (framework preset **Vite**) and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` as environment variables.

## Project structure

```
src/
  data/source.js        data loading (Supabase, n8n, URL, or sample data) and realtime subscription
  data/sampleTrades.js  sample data for demo mode
  lib/metrics.js        percentage calculations
  lib/format.js         formatting of %, prices and dates
  components/           KPI tiles, chart and tables
  App.jsx               layout and bot selector
n8n/
  StockAgentV3-dashboard.json   example n8n workflow (V3 rules + dashboard webhook)
```

## Tech stack

React 19 · Vite · Recharts · Supabase (Postgres, Realtime, Edge Functions) · n8n · Alpaca Market Data API · Vercel

---

Built by **AFY Labs**.
