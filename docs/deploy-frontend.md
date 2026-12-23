# Deploy the frontend to Vercel or Netlify

`frontend/vercel.json` and `frontend/netlify.toml` deploy the Vite frontend to a static host, with an SPA fallback so React Router routes load `index.html` (#416).

## Vercel

1. Import the repository and set **Root Directory** to `frontend`.
2. The build command (`npm run build`) and output directory (`dist`) come from `vercel.json`.
3. Deploy.

## Netlify

1. Import the repository and set **Base directory** to `frontend`.
2. The build command and publish directory come from `netlify.toml`.
3. Deploy.

## Environment variables

Add the `VITE_*` variables from `frontend/.env.example` in the host's environment settings (Project Settings → Environment Variables). They are baked in at build time, so redeploy after changing them. Never put secrets in `VITE_*` variables, because they are visible in the browser bundle.
