# Trading Journal

A web app for logging trades and reviewing how you trade: P&L and statistics, daily journal entries, playbooks, a macro calendar and long-term planning.

## Quick start

You need Docker with Docker Compose.

```bash
./start.sh
```

This runs `docker compose up --build`. Once it is up:

| Service | Address |
|---------|---------|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8080 |
| PostgreSQL | `localhost:5443`, database `journal_db`, user and password `postgres` |

Sign in with the demo account, which comes with sample trades, playbooks and journal entries:

- email: `demo@local.dev`
- password: `demo12345`

Stop everything with `docker compose down`.

## Features

| View | What it does |
|------|--------------|
| Trades | Metrics, P&L charts, monthly calendar and a sortable trade log |
| Trade details | Costs, planned and realized R, review, mistakes, checklist, screenshots and results that day |
| Chart | Embedded TradingView chart |
| Analytics | **Overview:** key metrics, distribution of R, and results by playbook, tag, mistake, symbol, time and more. **Risk:** confidence in the average trade, Monte Carlo simulation and drawdowns. **Behaviour:** results after losing streaks, by trade of the day, and the cost of mistakes |
| Calendar | Daily results alongside macro events |
| Journal | Plan, notes and lessons for each day, next to that day's trades |
| Playbook | Setups, rules and checklists |
| Long Term | Themes, watchlist, goals and reviews |
| Budget | Monthly income, expenses and money set aside in PLN, with yearly totals, savings goals and the value of your investments. Imports and exports XLSX |
| Import | Trade history from Forex Tester Online (XLSX or CSV), kept in a separate account |
| Admin | User management, statistics and configuration (admin role only) |

Press `Ctrl+K` (`Cmd+K` on a Mac) anywhere to jump to a page, account or trade.

### How P&L is calculated

```text
gross P&L = (exit - entry) × position size × point value     (sign flipped for shorts)
net P&L   = gross P&L - commission + swap
R         = net P&L / (|entry - stop loss| × position size × point value)
```

All statistics use net P&L. Swap is negative when you paid it.

Point value is what a 1.0 price move is worth in USD for one unit of size: 1 for shares, 20 for NQ, 50 for ES. For pairs quoted in another currency it is the conversion rate to USD, so 1/rate for USDJPY.

New trades get it filled in for common US futures, USD forex pairs and stocks. Any other ticker defaults to 1, so check it for instruments such as options or non-US contracts. Crosses such as EURJPY have to be entered by hand.

Trade times are stored as local time without a time zone.

### Importing from Forex Tester Online

Export the trade history from the terminal and open the file on the Import page. Each project goes into its own account with its own starting balance, so backtests never mix with your main trades. Importing a newer export of the same project adds only the new trades; trades already imported are not updated.

If the file has no commissions, you can enter one per contract or lot before importing. It covers opening and closing together.

The export contains only the final stop loss. If a trade's comment has `INITIAL_SL=46` (distance in ticks), that is used as the original stop. Otherwise a stop at or past the entry is dropped and the trade has no R.

### Budget

Each month has four tables: income, business expenses, personal expenses, and savings and investments. Money moved to savings or a broker is not counted as spent. The goal is the amount to set aside each month.

On the Savings tab, enter what an account is worth at the end of a month to see your gain. Deposits made later are added to that value.

**Export** saves the selected year as a workbook with a summary, one sheet per month and a savings sheet, with working formulas. **Import** reads the same layout: sheets named `Sty`, `Lut`, `Mar` and so on, each with a `WPŁYWY` table. It replaces the months found in the file.

## Development

Requirements: Java 21+, Node.js 22 and Docker for the database.

```bash
docker compose up -d db

cd backend && sh mvnw spring-boot:run

cd frontend && npm ci && npm run dev
```

Vite proxies `/api` and `/files` to `http://localhost:8080`. Set `BACKEND_URL` to use another address.

### Tests

```bash
cd frontend && npm test
cd backend && sh mvnw test    # needs the database running
```

### Migrations

Flyway migrations live in `backend/src/main/resources/db/migration`. The `dev` profile also loads the demo data from `db/dev`.

## Configuration

The backend has two Spring profiles. `dev` is the default and needs no setup. The Docker image defaults to `prod`, which reads these variables:

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | yes | `jdbc:postgresql://host:port/dbname` |
| `DATABASE_USERNAME` | yes | Database user |
| `DATABASE_PASSWORD` | yes | Database password |
| `JWT_SECRET` | yes | At least 32 characters |
| `FRONTEND_URL` | yes | Public frontend URL |
| `JWT_EXPIRATION_MS` | no | Token lifetime, 24 hours by default |
| `ADMIN_USERNAME` | no | User who gets the admin role |
| `APP_UPLOAD_DIR` | no | Upload directory, `/app/uploads` by default |
| `FINNHUB_API_KEY` | no | Stock prices |
| `EXCHANGERATE_API_KEY` | no | Forex prices |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD` | no | Mail server for password resets |

The frontend image needs `BACKEND_URL`, the address nginx proxies API requests to.

## API

`POST /api/auth/register`, `/login`, `/forgot-password` and `/reset-password` are public. Everything below needs an `Authorization: Bearer <token>` header.

| Endpoint | Description |
|----------|-------------|
| `GET /api/me` | Current user |
| `PUT /api/users/balance` | Set the starting balance |
| `/api/trades` | Trades (CRUD) |
| `/api/trades/{id}/attachments` | Trade screenshots |
| `/api/accounts` | Accounts: list, set balance, delete |
| `POST /api/accounts/import` | Add trades to an account |
| `/api/playbooks` | Playbooks (CRUD) |
| `POST /api/playbooks/{id}/image` | Playbook image |
| `/api/journal` | Journal entries |
| `GET /api/budget` | All budget months, goals and savings |
| `PUT /api/budget/months/{yyyy-MM}` | Replace a month |
| `POST /api/budget/import` | Replace months and goals of one year |
| `/api/budget/pots` | Savings details: save, delete |
| `GET /api/macro-events` | Macro events |
| `/api/long-term` | Long-term entries (CRUD) |
| `GET /api/market/price/{symbol}` | Current price of a stock or forex pair |

## Tech stack

- **Backend:** Java 21, Spring Boot 3.5, Spring Security with JWT, Flyway
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Recharts
- **Database:** PostgreSQL 16
