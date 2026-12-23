# Deploy the backend to Fly.io

The backend ships a `Dockerfile` and `backend/fly.toml` for a single-command deploy (#415).

## Prerequisites

- [flyctl](https://fly.io/docs/flyctl/install/) installed and logged in (`fly auth login`).

## Deploy

From the `backend/` directory:

```bash
cd backend
fly launch --no-deploy --copy-config   # first time only; pick a unique app name
fly volumes create stellarsettle_data --size 1   # persistent SQLite storage
fly deploy
```

Check it with `fly status` and `curl https://<app-name>.fly.dev/healthz`.

## Environment variables

Non-secret settings live in the `[env]` block of `fly.toml` (see `backend/.env.example` for every supported variable). Secrets must be set with Fly secrets, never committed:

```bash
fly secrets set METADATA_API_KEY=your-secret-value
fly secrets set WEB_ORIGIN=https://your-frontend.example
```
