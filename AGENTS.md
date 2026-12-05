<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Persist dues analytics in an append-only event table; transaction triggers record payments and cancellations atomically so financial history survives cancellation.
- Run in-app dues reminders with one monthly SQL job and a unique member/month ledger; retries must not send duplicate notifications.
- Dues AI assistant runs in a server function with the caller's Supabase client so RLS limits it to treasury managers; model openai/gpt-6-astra via @lovable.dev/ai-gateway.
- Message replies reference a message in the same conversation, enforced by a database trigger; reactions use RLS and soft toggles for filtered live updates.
- Voice recording uses the browser MediaRecorder with stopped microphone tracks, a two-minute cap and a preview before sending.
- Keep shared visual treatments in global semantic tokens and AppShell; page sections are unframed and individual content uses restrained cards so modules stay visually consistent.
- Use PageHeading for module titles and shared list-card treatments for repeated records; consistent visual hierarchy must not alter module permissions or workflows.
- Expose the cash total through the caller-authorized aggregate RPC only; never widen transaction SELECT policies to display a balance. Invalidate the cash-balance query after treasury mutations.
