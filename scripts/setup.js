#!/usr/bin/env node
/**
 * scripts/setup.js
 *
 * Run once after cloning:
 *   node scripts/setup.js
 *
 * What it does:
 *   1. Generates a NEXTAUTH_SECRET if .env.local doesn't exist
 *   2. Creates .env.local from .env.example
 *   3. Tells you what to do next
 */

const fs     = require('fs')
const path   = require('path')
const crypto = require('crypto')

const root       = path.join(__dirname, '..')
const envExample = path.join(root, '.env.example')
const envLocal   = path.join(root, '.env.local')

if (fs.existsSync(envLocal)) {
  console.log('✓ .env.local already exists — skipping generation')
} else {
  const secret = crypto.randomBytes(32).toString('base64')
  let content  = fs.readFileSync(envExample, 'utf-8')
  content = content.replace('generate-with-openssl-rand-base64-32', secret)
  fs.writeFileSync(envLocal, content)
  console.log('✓ Created .env.local with a generated NEXTAUTH_SECRET')
}

console.log(`
╔══════════════════════════════════════════════════════════════╗
║                    QA Hub — Setup Complete                   ║
╠══════════════════════════════════════════════════════════════╣
║                                                              ║
║  Next steps:                                                 ║
║                                                              ║
║  1. Start PostgreSQL (Docker):                               ║
║     docker compose up -d postgres                            ║
║                                                              ║
║  2. Install dependencies:                                    ║
║     npm install                                              ║
║                                                              ║
║  3. Run database migrations:                                 ║
║     npm run db:migrate                                       ║
║                                                              ║
║  4. Seed with sample data:                                   ║
║     npm run db:seed                                          ║
║                                                              ║
║  5. Start development server:                                ║
║     npm run dev                                              ║
║                                                              ║
║  6. Open in browser:                                         ║
║     http://localhost:3000                                    ║
║                                                              ║
║  Dev login accounts (password not required):                 ║
║    admin@qahub.dev    — Admin                                ║
║    tester@qahub.dev   — Tester                               ║
║    dev@qahub.dev      — Developer                            ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
`)
