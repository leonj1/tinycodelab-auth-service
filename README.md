# TinyCodeLab Auth Service

A standalone OAuth authentication service for GitHub, Vercel, and Claude. Built with Hono and Convex.

**Use this when you need:** Multi-provider OAuth in a separate microservice, session management with JWE encryption, or Claude subscription integration.

## Quick Start

**Prerequisites:** Node.js 20+, npm

```bash
# Install
npm install

# Configure (copy and edit with your OAuth credentials)
cp .env.example .env

# Run tests
make test

# Start dev server
npm run dev
```

Server runs at `http://localhost:3001`. Health check: `GET /health`

## Configuration

Required environment variables in `.env`:

| Variable | Description |
|----------|-------------|
| `ENCRYPTION_KEY` | `openssl rand -hex 32` |
| `JWE_SECRET` | `openssl rand -base64 32` |
| `GITHUB_CLIENT_ID` | GitHub OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth app secret |

Optional: `VERCEL_CLIENT_ID`, `VERCEL_CLIENT_SECRET`, `CLAUDE_CODE_OAUTH_CLIENT_ID`

## API Reference

| Endpoint | Description |
|----------|-------------|
| `GET /health` | Health check |
| `GET /api/auth/info` | Current session |
| `GET /api/auth/signin/github` | Start GitHub OAuth |
| `GET /api/auth/github/callback` | GitHub callback |
| `POST /api/auth/claude/connect` | Start Claude OAuth |
| `GET /api/auth/claude/status` | Claude subscription status |

## Development

```bash
npm run dev          # Start with hot reload
npm run test         # Run tests
npm run type-check   # TypeScript check
```
