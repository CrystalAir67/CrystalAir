# AeroMarket

AeroMarket is a Discord marketplace bot. Discord is used to browse products and manage sellers; the **Purchase** buttons send buyers to your own hub checkout pages. Roblox accounts are linked through a one-time code entered inside your Roblox experience.

## Requirements
- Node.js 20+
- Discord application/bot
- Public HTTPS host for the API
- Roblox experience with HTTP requests enabled

## Install
1. Copy .env.example to .env and set DISCORD_TOKEN, CLIENT_ID, GUILD_ID and a long random ROBLOX_VERIFY_SECRET.
2. Run npm install.
3. Run npm run register.
4. Run npm start.

Invite the bot with bot and applications.commands scopes. Give it Send Messages, Embed Links and Use Application Commands permissions.

## Roblox verification
1. Host this app behind HTTPS and set API_URL in roblox/VerificationServer.server.lua to your public /api/roblox/verify endpoint.
2. Set SHARED_SECRET in that Script to the exact ROBLOX_VERIFY_SECRET from .env. Keep it server-side only.
3. Enable Game Settings > Security > Allow HTTP Requests.
4. Put VerificationServer.server.lua in ServerScriptService.
5. Create StarterGui/VerificationGui/Frame with a TextBox named CodeBox, TextButton named VerifyButton and optional TextLabel named Status. Put VerificationClient.local.lua in VerificationGui.
6. A user runs /verify in Discord and enters the six-digit code in the game. Codes expire after 10 minutes and are single-use.

## Commands
- /verify — create a one-time game verification code
- /profile [user] — view linked Roblox account
- /products [search] — browse approved listings with hub purchase links
- /apply about — submit seller application
- /product-add — submit product (requires linked Roblox account)
- /product-review — staff approval/rejection
- /analytics and /manage — staff marketplace overview

## Important
- Set STAFF_ROLE_IDS to comma-separated staff role IDs. Manage Server permission is also accepted.
- The current product button redirects to the stored HTTPS hub URL. Use a product-specific checkout URL for each listing.
- This starter does not claim that a redirect is a sale. To track actual orders, revenue, refunds and seller payouts, integrate a signed server-to-server webhook from your hub after checkout.
- Seller application records are stored in SQLite. Configure a private staff review channel before launch; this starter posts an application in the channel where /apply is run.
- Add rate limiting, backups, monitoring, privacy/retention notices and stronger operational controls before a public launch.
