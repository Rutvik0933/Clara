# Website content, photos and contact-form inquiries

The `clara-offers-api` Worker (`worker/offer-sync-worker.js`) now stores:

| Path | What | Who can write |
|---|---|---|
| `/api/content` | All website text, prices and photo links edited in the admin panel | Admin password |
| `/api/images` | Photos uploaded from the admin panel (JPG, PNG, WebP, max 4 MB) | Admin password |
| `/api/offer` | The live offer popup | Admin password |
| `/api/inquiries` | Contact-form and bulk-order requests | Anyone can send, only admin can read |

Everything is kept in the existing `OFFERS` KV namespace under separate key
prefixes, so no new binding is needed. After updating `worker/offer-sync-worker.js`,
paste it into Cloudflare again and press **Deploy**.

## Contact-form inquiries

The **Send Us a Message** form posts to the `clara-offers-api` Cloudflare Worker
(`worker/offer-sync-worker.js`), the same Worker that publishes offers. It stores
each inquiry in Workers KV, and the admin panel's **Customer Requests** tab
loads them with the offer-sync token (`OFFER_ADMIN_TOKEN`).

## Admin password

The admin panel has a single password: the `OFFER_ADMIN_TOKEN` secret of the
`clara-offers-api` Worker. Logging in checks it with the Worker, so it is never
stored in the website's code. Cloudflare never shows a secret again after it is saved.
If you forget it, set a new one:

1. Make a strong random password, for example in PowerShell:
   `-join ((48..57)+(65..90)+(97..122) | Get-Random -Count 32 | % {[char]$_})`
2. Cloudflare → `clara-offers-api` → **Settings** → **Variables and secrets** → pencil icon on
   `OFFER_ADMIN_TOKEN` → paste the new value → **Deploy**.
3. Log in to `admin.html` with it and let your browser save the password.

## Deploy (one time)

1. Cloudflare Dashboard → **Workers & Pages** → `clara-offers-api` → **Edit code**.
2. Replace the code with `worker/offer-sync-worker.js` and **Deploy**.
3. Nothing else is required: inquiries are stored in the existing `OFFERS` KV
   namespace under the `inquiry:` prefix.
   - Optional: create a separate KV namespace and bind it to the Worker as
     `INQUIRIES` to keep them apart from offers.
4. Upload the updated `index.html`, `script.js`, `styles.css`, `offer-config.js`,
   `admin.html`, `admin.js` and `admin.css` to the website.

Deploy the Worker first. Until it is deployed, the form cannot save messages and
visitors are shown a "send it on WhatsApp instead" link with their message pre-filled.

## Test

1. Submit the form on https://pureluxuriouswater.com/ — you should see the green "Thank you" message.
2. Open `admin.html` and log in. The admin password is the Worker's `OFFER_ADMIN_TOKEN` secret.
   Open **Customer Requests**: the inquiry appears with WhatsApp / Call / Mark Read / Delete buttons.

## Limits and protection

- Accepted only from `pureluxuriouswater.com` / `www.pureluxuriouswater.com` pages.
- Name, 10+ digit phone, valid email and inquiry type are required; messages are cut at 3,000 characters.
- A hidden honeypot field silently drops simple bots.
- At most 5 inquiries per visitor IP every 10 minutes.
- The admin list shows the newest 200 inquiries. Workers KV free plan allows 1,000 writes per day.

## Instant alerts for new inquiries (optional)

Each new inquiry can be sent to Telegram, email, or both. A channel turns on as
soon as its secrets are added in Cloudflare: `clara-offers-api` → **Settings** →
**Variables and Secrets** → **Add** (type **Secret**), then deploy. If an alert
fails, the inquiry is still saved and shown in the admin panel.

### Telegram (free, instant phone notification)

1. In Telegram, open **@BotFather**, send `/newbot`, and follow the steps. Copy the bot token it gives you.
2. Open your new bot and send it any message (for example "hi").
3. In a browser, open `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates` and copy the number after `"chat":{"id":`.
   - For a team group: add the bot to the group, send a message there, and use that group's id (it starts with `-`).
4. Add the secrets:
   - `TELEGRAM_BOT_TOKEN` — the token from step 1
   - `TELEGRAM_CHAT_ID` — the number from step 3

### Email (via Resend, free up to 100 emails/day)

1. Create an account at resend.com and verify `pureluxuriouswater.com` under **Domains** (it gives you DNS records to add in Cloudflare DNS).
2. Create an API key under **API Keys**.
3. Add the secrets:
   - `RESEND_API_KEY` — the API key
   - `ALERT_EMAIL_FROM` — e.g. `Pure CLARA Website <alerts@pureluxuriouswater.com>` (must use the verified domain)
   - `ALERT_EMAIL_TO` — where alerts go; separate several addresses with commas

Pressing **Reply** in the alert email answers the customer directly.

### Check it

Submit the website form. The alert arrives within a few seconds. If nothing arrives,
open the Worker's **Logs** in Cloudflare: failures are logged as "Telegram alert failed" or "Email alert failed".
