<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Project rules

- All data goes through `src/services/api.ts` (async functions over an in-memory mock); components and routes never hold data. Why: the file will be swapped for calls to a Java API, keeping the same signatures.
- All domain types live in `src/types/billing.ts`, with the field names of the API contract. Why: single contract to align with the backend.
- Pages read data in the browser with `useQuery` and the definitions in `src/lib/queries.ts`, not in route loaders. Why: the mock lives in browser memory, so a server render would show different data after a write.
- No backend, database or sign-in. Why: front-end only by the owner's decision.
- Interface copy is in English; money is formatted in BRL with `formatBRL` from `src/lib/format.ts`.
