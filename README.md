# UBC Court Availability

A Next.js and TypeScript app that combines availability for the UBC Tennis Centre courts into one hourly calendar.

## Run locally

```bash
pnpm install
pnpm dev
```

Then open <http://localhost:3000>.

## Deploy to Vercel

1. Push this folder's contents to a GitHub repository.
2. Import that repository at <https://vercel.com/new>.
3. Keep the detected Next.js defaults and deploy.

No environment variables are required. Vercel runs the `/api/availability` server route, which retrieves the public UBC PerfectMind schedule when visitors load or refresh the page.

## Optional metadata URL

Vercel automatically supplies the production URL used for link-preview metadata. For another host, set `NEXT_PUBLIC_SITE_URL` to the site's full public URL.
