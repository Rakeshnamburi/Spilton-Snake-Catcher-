# Deploying SPILTON Snake Rescue

The project is three pieces:

| Piece | Folder | Runs on |
|---|---|---|
| API (FastAPI) | `services/api` | Render |
| Database (PostgreSQL) | — | Render (managed) |
| Website (Next.js) | `apps/web` | Render, Vercel or Netlify |
| Mobile (Expo) | `apps/mobile` | Expo Go / EAS build |

The API must be reachable over HTTPS by the browser, so it always goes on Render.

---

## Option A — Render for everything (recommended, one click)

1. Render dashboard -> **New +** -> **Blueprint** -> pick this repository -> **Apply**.
   `render.yaml` creates `spilton-pg` (Postgres), `spilton-api` and `spilton-web`.
2. Fill the values the blueprint cannot know (dashboard -> the service -> Environment):

   **spilton-api**
   - `API_PUBLIC_URL` = `https://spilton-api.onrender.com`
   - `WEB_APP_URL`   = `https://spilton-web.onrender.com`
   - `WEB_ORIGINS`   = `https://spilton-web.onrender.com`
   - `BREVO_API_KEY` = your Brevo key (needed for real email)
   - `OWNER_PASSWORD` = a strong password for the owner account

   **spilton-web**
   - `NEXT_PUBLIC_API_URL` = `https://spilton-api.onrender.com`

3. Nothing else to run. The API's start command is
   `alembic upgrade head && python -m app.db.bootstrap && uvicorn ...`, and
   `bootstrap` loads the whole national directory plus the seed **only when the
   database is empty**. The first boot therefore takes a few minutes; later boots
   only run two counts and start immediately. This matters because **free web
   services have no interactive Shell**.
4. If the web service was built before you set `NEXT_PUBLIC_API_URL`, redeploy it
   (Manual Deploy -> Clear build cache & deploy). That value is baked in at build time.

The national load is ~30 s on a laptop; on Render's free instance give it a few
minutes and keep the Shell tab open. It is safe to re-run.

### Free plan reality check

| Limit | What it means for you |
| --- | --- |
| Web service sleeps after 15 min idle | First visitor waits ~1 minute |
| **No Shell / SSH on free services** | Why `bootstrap` runs at startup instead |
| **Free Postgres expires 30 days after creation** | Your data is deleted 14 days after expiry unless you upgrade |
| Free Postgres is 1 GB | 662k villages fit in ~120 MB, so there is room |
| 750 free instance hours per workspace per month | One always-awake service uses ~720, so run one service |
| Outbound SMTP (25/465/587) is blocked | Why email goes through Brevo's HTTPS API |

Because the free database dies after 30 days, a public pilot should either
upgrade the database (a few dollars a month) or point `DATABASE_URL` at another
free Postgres such as **Neon** or **Supabase**, which do not expire. The app only
needs a `postgresql://` URL; it rewrites the driver automatically.

---

## Option B — Render API + Vercel website

1. Do **Option A** steps 1-3 for the API and database only (you can delete the
   `spilton-web` service afterwards).
2. On Vercel: **Add New Project** -> import this repository.
   - **Root Directory**: `apps/web`
   - Framework: Next.js (detected)
   - Environment variable: `NEXT_PUBLIC_API_URL` = `https://spilton-api.onrender.com`
3. Back on Render, add the Vercel domain to the API:
   - `WEB_ORIGINS` = `https://your-app.vercel.app`
   - `WEB_APP_URL` = `https://your-app.vercel.app`
4. Redeploy the API so CORS picks up the new origin.

Cross-host sign-in already works: the API accepts a CSRF token derived from the
session and returns it in the sign-in response, so the browser does not need to
read the API's cookie. Cookies are issued with `SameSite=None; Secure` whenever
`COOKIE_SECURE=true`.

---

## Option C — Render API + Netlify website

Same as Option B, but on Netlify: **Add new site -> Import an existing project**.
`netlify.toml` already sets the base to `apps/web`. Add `NEXT_PUBLIC_API_URL` in
Site settings -> Environment variables, then add the Netlify domain to
`WEB_ORIGINS` on the API.

---

## Environment variables the API understands

| Key | Purpose |
|---|---|
| `DATABASE_URL` | Postgres URL. `postgresql://` is rewritten to `postgresql+psycopg://` automatically. |
| `JWT_SECRET` | Session signing key. `generateValue: true` in the blueprint. |
| `ENVIRONMENT` | `production` on a host. |
| `COOKIE_SECURE` | `true` on HTTPS. |
| `COOKIE_SAMESITE` | `auto` (default) -> `none` when cookies are secure, else `lax`. |
| `WEB_ORIGINS` | Comma-separated browser origins allowed by CORS. |
| `API_PUBLIC_URL` | Public URL of the API (OAuth redirects). |
| `WEB_APP_URL` | Public URL of the website (OAuth redirects). |
| `BREVO_API_KEY` | Brevo key. Without it, codes are printed in the API log. |
| `BREVO_SENDER_EMAIL` | Verified Brevo sender. Defaults to `spiltoconnections@gmail.com`. |
| `CONTACT_EMAIL` | Where website enquiries are delivered. |
| `OWNER_EMAIL` / `OWNER_PASSWORD` | The owner account created by the seed. |
| `RESCUER_STALE_MINUTES` | How long a catcher stays visible without checking in. |
| `REQUIRE_EMAIL_VERIFICATION` | `false` disables the signup email gate. |

---

## After deploying — smoke checklist

1. `https://<api>/health` returns `{"status":"ok"}`.
2. `https://<api>/docs` lists the endpoints.
3. Open the website, sign in as the owner, and check the header shows
   **Find a catcher** and **Join as catcher**.
4. Register a new account: the confirmation email arrives and sign-in is blocked
   until you enter the code.
5. `/rescuers` -> Telangana -> Hyderabad -> type "amb" in the village box.
6. Book a catcher, send a chat message containing a phone number, and confirm it
   is shown as `[number hidden]`.
