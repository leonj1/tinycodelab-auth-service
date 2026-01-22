# TinyCodeLab Auth Service

Standalone authentication service extracted from the coding-agent-template monolith.

## Features

- GitHub OAuth (sign-in and account connection)
- Vercel OAuth
- Claude OAuth (subscription management)
- Session management with JWE encryption
- PostgreSQL database with Drizzle ORM

## Setup

1. Copy `.env.example` to `.env` and fill in the values
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Push database schema:
   ```bash
   pnpm db:push
   ```
4. Start the development server:
   ```bash
   pnpm dev
   ```

## API Endpoints

### Health Check
- `GET /health` - Service health check

### Session
- `GET /api/auth/info` - Get current session info
- `GET /api/auth/signout` - Sign out user

### GitHub OAuth
- `GET /api/auth/signin/github` - Initiate GitHub OAuth
- `GET /api/auth/github/callback` - GitHub OAuth callback
- `GET /api/auth/github/status` - Check GitHub connection status
- `POST /api/auth/github/disconnect` - Disconnect GitHub account

### Vercel OAuth
- `POST /api/auth/signin/vercel` - Initiate Vercel OAuth
- `GET /api/auth/callback/vercel` - Vercel OAuth callback

### Claude OAuth
- `POST /api/auth/claude/connect` - Initiate Claude OAuth
- `GET /api/auth/claude/callback` - Claude OAuth callback (redirect)
- `POST /api/auth/claude/callback` - Claude OAuth callback (JSON body)
- `GET /api/auth/claude/status` - Check Claude subscription status
- `DELETE /api/auth/claude/disconnect` - Disconnect Claude subscription

## Database Tables

- `users` - User profiles and primary OAuth accounts
- `accounts` - Additional connected accounts (GitHub)
- `keys` - User API keys for various services
- `claude_subscriptions` - Claude OAuth subscriptions
- `administrators` - Site administrators

## Environment Variables

See `.env.example` for required environment variables.

## Development

```bash
# Start dev server
pnpm dev

# Type check
pnpm type-check

# Generate database migrations
pnpm db:generate

# Apply migrations
pnpm db:migrate

# Open Drizzle Studio
pnpm db:studio
```
