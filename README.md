:)

## To-do list

`/tdl` matches the site's beige background and Instrument Serif typography, with a darker blue for readable controls.

Click “enter password” three times or press Space three times to enter. Each browser remembers entry for one year. This is an intentional hidden-entry trick, not password protection.

Add, complete, filter, and delete tasks; undo restores the latest deletion or cleared group. The shared list syncs through `/api/tdl` every two seconds while visible and on focus/reconnection. Pending edits are saved locally and retried offline.

Storage uses existing `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` or `KV_REST_API_URL` / `KV_REST_API_TOKEN`. Optional `TDL_SESSION_SECRET` provides a separate signing secret. Operations are atomic per task and retry-idempotent for seven days; edits to the same task use server arrival order.

Deployment note: the live Vercel source contains additional pages not present in this Git checkout. Preserve the live source files and routing when deploying this addition; do not replace the entire live site with this checkout.
