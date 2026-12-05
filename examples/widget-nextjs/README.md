# Quills Support Agent — Next.js App Router Example

Reference Next.js App Router integration using `@quills/widget`:

- **`next.config.ts`:** Same-origin `beforeFiles` rewrite via `createQuillsProxyRewrite` (`@quills/widget/next/server`).
- **`app/api/support/token/route.ts`:** Zero-dependency Edge Runtime HS256 JWT route via `createQuillsTokenRoute`.
- **`app/support-agent.tsx`:** Drop-in `<QuillsNextSupport />` client component with `usePathname()` sync, `excludePaths`, and `useQuillsSupport()` unread badge button.

## Environment Variables (`.env.local`)

```env
QUILLS_WIDGET_SECRET=wgt_your_server_only_secret
QUILLS_API_URL=http://127.0.0.1:1390/api
NEXT_PUBLIC_QUILLS_URL=http://127.0.0.1:1390
NEXT_PUBLIC_QUILLS_WORKSPACE=quills_portal_demo
```
