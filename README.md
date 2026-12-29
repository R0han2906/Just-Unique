# Just Unique

A word game for 4 to 10 friends in one place, each on their own phone or computer.
Everyone answers the same prompt. Exactly 2 matching players get 3 points each. Everything else gets 0.

React, Vite and Tailwind in the browser. Node.js, Express and Socket.IO on the server. Rooms live in server memory, so there is no database.

## Run it on your computer

You need Node.js 22.

```
npm install
npx vite build
node --import tsx server/index.ts
```

Open http://localhost:3000. Phones on the same Wi-Fi can open `http://YOUR-COMPUTER-IP:3000`.

To work on the design with live reload, keep the server running and start `npx vite` in a second terminal.

To try it alone, open the game in four tabs. A duplicated tab counts as a new player, so that works too.

## Ways to join a room

- Type the 4-letter code into the boxes on the home page.
- Open the invite link. The host's **Share link** button sends it, and the code is already filled in.
- Scan the host's QR code with the phone camera, or with **Scan QR** on the home page.
- Paste a code or a whole invite link into the boxes, or tap **Paste**.

**Scan QR** and **Paste** need a secure page, so they appear on `https://` addresses and on `localhost`. Render gives you `https://`. On a plain `http://YOUR-COMPUTER-IP:3000` address the two buttons are hidden and everything else works.

## Run the tests

```
npx vitest run
```

## Put it online for free with Render

1. Push this folder to a GitHub repository.
2. Sign up at https://render.com with GitHub.
3. Choose **New**, then **Web Service**, and pick the repository.
4. Fill in these settings:
   - Language: **Node**
   - Build command: `npm ci --include=dev && npx vite build`
   - Start command: `node --import tsx server/index.ts`
   - Instance type: **Free**
   - Health check path (under Advanced): `/healthz`
5. Click **Deploy**. Your game is at `https://YOUR-NAME.onrender.com`.

`render.yaml` holds the same settings if you prefer a Render Blueprint.

What to expect on the free plan:

- The server sleeps after 15 quiet minutes and takes about a minute to wake. An open game keeps it awake.
- Rooms are lost when the server sleeps, restarts or redeploys. Players then see "Room expired".
- The plan includes 5 GB of traffic a month. Without a payment card, Render pauses the service if you go over, and does not bill you.

## Change the game

| What | Where |
| --- | --- |
| Prompts | `server/prompts.json` |
| Timers, points, player limits | `server/config.ts` |
| Matching rules | `server/matching.ts` |
| Phases, votes, host, pausing | `server/room.ts` |
| Screens | `client/src/screens/` |
| Colours, fonts, shadows, page colour per level | `client/src/styles.css` |
| Buttons, timer bar and other shared parts | `client/src/ui.tsx` |
| The ten characters | `client/src/Avatar.tsx` |
| QR scanner | `client/src/Scanner.tsx` |

## About the Next.js files

`next.config.ts`, `src/`, `drizzle.config.json` and `eslint.config.mjs` belong to the online builder this was made in. They only wrap the Express server for its preview. That is also why `npm start` and `npm run build` run Next.js, so use the commands above instead. Render never runs these files.
