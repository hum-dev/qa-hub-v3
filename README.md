# QA Hub

Internal QA management platform — replaces Excel, WhatsApp, and email-based workflows with a centralised, real-time, role-aware testing environment.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) + TypeScript |
| Styling | Tailwind CSS + ShadCN UI |
| Database | PostgreSQL + Prisma ORM |
| Real-time | Socket.io (custom Node server) |
| Auth | NextAuth.js + Azure AD B2C |
| File storage | Azure Blob Storage |
| Charts | Recharts |
| Validation | Zod |
| Tests | Vitest (unit) + Playwright (E2E) |

---

## Prerequisites

- **Node.js** ≥ 20
- **PostgreSQL** running locally (or connection string to a remote instance)
- **Azure** resources (Blob Storage + AD B2C) — optional for local dev, required for production

---

## Local Setup

### 1. install

```bash

npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Open `.env.local` and set at minimum:

```env
NEXTAUTH_SECRET=any-random-32-char-string
DATABASE_URL=postgresql://postgres:password@localhost:5432/qa_hub
NODE_ENV=development
```

For local dev you can leave all Azure vars blank — the app will use a credentials-based dev login that bypasses Azure AD B2C.

Generate a secret quickly:
```bash
openssl rand -base64 32
```

### 3. Set up the database

```bash
# Create tables
npm run db:migrate

# Seed with sample data (3 users, 1 project, 3 modules, 5 test cases, 3 issues)
npm run db:seed
```

### 4. Run the development server

```bash
npm run dev
# → http://localhost:3000
```

The custom `server.ts` starts Next.js and Socket.io on the same port.

### 5. Open Prisma Studio (optional)

```bash
npm run db:studio
# → http://localhost:5555
```

---

## Dev Login

In development mode, a simple email-based login bypasses Azure AD B2C.
Use any of the seeded accounts:

| Email | Role |
|---|---|
| `admin@qahub.dev` | Admin — full access |
| `tester@qahub.dev` | Tester |
| `dev@qahub.dev` | Developer |

---

## Running Tests

### Unit tests (Vitest)

```bash
npm test

# Watch mode
npm run test:watch

# With UI
npx vitest --ui
```

Covers:
- `@mention` regex extraction
- All Zod schemas (valid + invalid inputs)
- Template parsing + column mapping logic (SheetJS)

### E2E tests (Playwright)

Requires the dev server to be running (Playwright starts it automatically via `webServer` config).

```bash
# Run all E2E specs
npm run test:e2e

# Run a specific spec
npx playwright test tests/e2e/auth.spec.ts

# Interactive UI mode
npx playwright test --ui

# Headed (see the browser)
npx playwright test --headed
```

E2E specs:
- `auth.spec.ts` — login, logout, role-aware sidebar, admin redirect guard
- `testExecution.spec.ts` — module navigation, RunTestDialog, PASS/FAIL/BLOCKED, add test case
- `issueLogging.spec.ts` — issue list, filters, search, developer status update, split-pane view
- `mention.spec.ts` — notification bell, @mention creates notification in second browser context
- `templateImport.spec.ts` — upload .xlsx, column mapper UI (skipped in CI without Azure)

---

## Project Structure

```
qa-hub/
├── server.ts              # Entry: Next.js + Socket.io on one port
├── app/
│   ├── (auth)/login/      # Login page
│   └── (app)/             # Protected shell
│       ├── dashboard/     # Summary tiles + Recharts
│       ├── projects/      # Project list + detail
│       ├── modules/[id]/  # Test cases table + presence
│       │   └── issues/    # Split-pane issue view + comments
│       ├── issues/        # Global issues with filters
│       ├── templates/     # Upload → parse → column map → import
│       └── admin/         # User management (ADMIN only)
├── app/api/               # 16 REST endpoints
├── components/            # UI components
├── hooks/                 # useSocket, usePresence, useNotifications
├── lib/                   # prisma, socket, auth, blob, validators, api helpers
├── prisma/                # schema.prisma + seed.ts
└── tests/
    ├── unit/              # Vitest specs
    └── e2e/               # Playwright specs
```

---

## Key Features

### Real-time via Socket.io

All state changes emit to the right rooms automatically:

| Action | Event | Who sees it |
|---|---|---|
| Run test (PASS/FAIL/BLOCKED) | `module:testcase-updated` | Everyone in that module |
| Issue status change | `issue:updated` | Everyone in that project |
| @mention in comment | `notification:new` | Mentioned user only |
| New issue logged | `activity:new` | Everyone in that project |
| User opens module tab | `module:presence` | Everyone in that module |

### RBAC

| Action | ADMIN | TESTER | DEVELOPER |
|---|---|---|---|
| Create projects/modules | ✅ | ❌ | ❌ |
| Import templates | ✅ | ❌ | ❌ |
| Assign users | ✅ | ❌ | ❌ |
| Run tests | ✅ | ✅ | ❌ |
| Log issues | ✅ | ✅ | ❌ |
| Update issue status | ✅ | ❌ | ✅ |
| Comment on issues | ✅ | ✅ | ✅ |
| View everything | ✅ | ✅ | ✅ |

---

## Deploying to Azure

### 1. Provision resources

- **Azure App Service** — Node 20 LTS, Linux
- **Azure Database for PostgreSQL** Flexible Server
- **Azure Blob Storage** — create two containers: `templates`, `attachments`
- **Azure AD B2C** — create tenant, user flow `B2C_1_signupsignin`, app registration
- **Azure Application Insights**

### 2. Set App Service environment variables

```bash
az webapp config appsettings set \
  --name qa-hub \
  --resource-group rg-qa \
  --settings \
  NEXTAUTH_URL="https://qa-hub.azurewebsites.net" \
  NEXTAUTH_SECRET="<secret>" \
  NODE_ENV="production" \
  AZURE_AD_B2C_TENANT_NAME="<tenant>" \
  AZURE_AD_B2C_CLIENT_ID="<client-id>" \
  AZURE_AD_B2C_CLIENT_SECRET="<client-secret>" \
  AZURE_AD_B2C_PRIMARY_USER_FLOW="B2C_1_signupsignin" \
  DATABASE_URL="postgresql://..." \
  AZURE_STORAGE_CONNECTION_STRING="DefaultEndpointsProtocol=https;..." \
  AZURE_STORAGE_CONTAINER_TEMPLATES="templates" \
  AZURE_STORAGE_CONTAINER_ATTACHMENTS="attachments" \
  APPLICATIONINSIGHTS_CONNECTION_STRING="InstrumentationKey=..."
```

### 3. Run database migrations

```bash
DATABASE_URL="<azure-connection-string>" npx prisma migrate deploy
```

### 4. GitHub Actions CI/CD

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Azure
on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run build
      - uses: azure/webapps-deploy@v3
        with:
          app-name: qa-hub
          publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
          package: .
```

### 5. Verify

- [ ] Login end-to-end through Azure AD B2C
- [ ] Socket.io connected (DevTools → Network → WS tab shows frames)
- [ ] File upload reaches Azure Blob Storage
- [ ] Application Insights shows live request traces
- [ ] Prisma Studio can connect to Azure PostgreSQL

---

## Common Issues

**`Module not found: Can't resolve 'fs'`**
`tailwindcss` is being bundled into the client. Ensure `next.config.ts` has `serverExternalPackages: ['tailwindcss']` and `globals.css` uses only `@tailwind` directives (not `@import 'tailwindcss'`).

**Socket.io not connecting**
Check that you're running via `npm run dev` (uses `server.ts`), not `next dev`. The standard Next.js server does not mount Socket.io.

**`NEXTAUTH_SECRET` error**
Run `openssl rand -base64 32` and set the result in `.env.local`.

**Prisma client out of date**
Run `npx prisma generate` after any schema change, then `npm run db:migrate`.
