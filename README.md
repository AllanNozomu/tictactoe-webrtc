# Tic Tac Toe Online

A two-player tic tac toe game you play with a friend over the internet.
One player **hosts** a game and gets a 6-character code and a link; the other
player **joins** by typing the code or opening the link.

- Plain HTML, CSS and JavaScript. No build step, no framework, no accounts to create.
- Players connect directly with **WebRTC** through [PeerJS](https://peerjs.com/).
  The free PeerJS cloud server only introduces the two browsers; after that
  every move goes straight from one browser to the other.
- Works on static hosting such as GitHub Pages. Join links use the URL hash
  (`.../#join=ABC123`), so they work from any folder.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The page and its look |
| `js/app.js` | Screens, board, score, messages between players |
| `js/game.js` | Game rules (winner, draw, whose turn), no DOM |
| `js/peer.js` | Hosting and joining with PeerJS |
| `js/config.js` | TURN relay settings, and optionally your own PeerJS server |
| `test/game.test.mjs` | Unit tests for the rules (`npm test`) |

## Run it locally

Any static file server works, for example:

```bash
npx serve -l 5173 .        # or: python3 -m http.server 5173
```

Open http://localhost:5173 in two browser windows (or two devices on the same
network), host in one and join from the other. `npm test` runs the rule tests
(Node 18 or newer).

## Deploy to GitHub Pages (allannozomu.com.br/tictactoe-webrtc/)

Your domain already points at GitHub Pages, so a new repository is published
under it automatically as a sub-path.

1. Create a new repository on GitHub, for example `AllanNozomu/tictactoe-webrtc`
   (public, or private on a paid plan).
2. Push this folder to it:
   ```bash
   git remote add origin https://github.com/AllanNozomu/tictactoe-webrtc.git
   git push -u origin main
   ```
3. Add the TURN relay secret (see "STUN and TURN" below): **Settings > Secrets
   and variables > Actions > New repository secret**, name
   `TURN_CREDENTIALS_URL`, value your Metered credentials URL.
4. In **Settings > Pages**, under **Build and deployment**, set **Source** to
   **GitHub Actions**. The workflow in `.github/workflows/pages.yml` runs the
   tests, writes the secret into `js/config.js` and publishes the site on
   every push to `main` (re-run it from the **Actions** tab after changing the
   secret).
5. The game is live at **https://allannozomu.com.br/tictactoe-webrtc/**.
   Join links look like `https://allannozomu.com.br/tictactoe-webrtc/#join=ABC123`.

Do **not** add a `CNAME` file to this repository: the custom domain is set on
your `AllanNozomu.github.io` site, and project repositories inherit it. If you
would rather serve the game at its own subdomain (say `ttt.allannozomu.com.br`),
add that domain under **Settings > Pages > Custom domain** and create a DNS
`CNAME` record from `ttt` to `allannozomu.github.io`.

The `.nojekyll` file tells GitHub Pages to serve the files as they are.

## How the connection works, and its limits

1. The host registers the code with the PeerJS server as
   `allannozomu-tictactoe-<CODE>`.
2. The guest asks the PeerJS server for that code; the server passes the WebRTC
   offer and answer between the two browsers.
3. Once the data channel opens, both browsers leave the PeerJS server. The code
   is freed, so a third person who tries it gets "No game found".

**STUN and TURN (set this up).** STUN (Google's and Cloudflare's, already
configured) lets two players on ordinary home networks connect directly. When
one player is on **mobile data** or a strict Wi-Fi network (office, school),
a direct connection is often impossible and the browser shows
`ICE failed` / `Negotiation of connection ... failed`. Those players need a
**TURN relay**, which passes the (tiny) game traffic through a server.
PeerJS's old built-in relay no longer works, so add your own free one in
`js/config.js`:

- **Option A: Metered Open Relay** (free, 20 GB a month, far more than tic tac
  toe will ever use). Sign up at https://www.metered.ca/tools/openrelay/,
  copy your app's credentials URL
  (`https://YOURAPP.metered.live/api/v1/turn/credentials?apiKey=...`) and save
  it as the `TURN_CREDENTIALS_URL` repository secret, so it never sits in git.
- **Option B: fixed credentials**, such as ExpressTURN's free plan
  (https://www.expressturn.com) or your own coturn server. Fill in
  `turnServer.urls`, `username` and `credential`.

Keeping the key in a secret keeps it out of the source code, but the browser
still needs it, so anyone can find it in the published page. That is how
every browser-only TURN setup works. Limit the damage in the Metered
dashboard: set a monthly usage cap (and allowed domains, if offered), and
rotate the key if it is ever abused.

**The public PeerJS server** (0.peerjs.com) is free and has no uptime
guarantee. If it is ever down or slow, run your own
[peerjs-server](https://github.com/peers/peerjs-server) (it runs on any
Node.js host) and set `peerServer` in `js/config.js`.

## Messages between players

Small JSON messages over the data channel:

| Message | Meaning |
| --- | --- |
| `{ t: 'hello', name }` | My display name |
| `{ t: 'move', round, i }` | I played cell `i` (0 to 8) in this round |
| `{ t: 'again', round }` | Start round number `round` |
| `{ t: 'bye' }` | I left the game |

The host is always X and the guest O. X starts odd rounds and O starts even
rounds. Both browsers check every move with the same rules, so a move that
arrives out of turn is ignored.
