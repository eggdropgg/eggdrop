# EggDrop

The browser client and Node.js server in this folder work together. The five wireframes correspond to the loading screen, public room directory, guest waiting room, host waiting room, and Strawberry Garden match. The columns labeled “Ad banner” are placeholders. The upload supplies the fried-egg header graphic and loading video. The arena reuses the existing game's sprites and drawing routines.

## Play locally

1. Install Node.js 22 or 24. Open a terminal in the folder containing this README.
2. Run the server in that terminal.

   ```sh
   cd server
   npm ci
   npm start
   ```

3. In another terminal opened in the folder containing this README, run `python3 -m http.server 8000 --directory client`. This serves the plain files directly.
4. Open http://localhost:8000 in your browser. Create a room. Click **Start solo game** to play alone or open the invite link in a second tab. Every human guest must select **I’m ready** before the host can start.
5. Move with the arrow keys or WASD. Hold to walk, release to stop in place, or press a new direction to turn. Press Space to drop an egg. Touch controls appear on touch-first devices.

## Publish on Render and GitHub Pages

1. Put the contents of this folder in the root of a GitHub repository, including the .github folder. Use the main branch. For GitHub Free, use a public repository for Pages.
2. On Render, create a Blueprint from that repository using render.yaml. Alternatively, create a Node Web Service manually with **Root Directory** set to `server`, **Build Command** set to `npm ci --omit=dev`, **Start Command** set to `npm start`, the Free plan, and **Health Check Path** set to `/health`.
3. Open the actual Render service URL with /health appended. It should read “EggDrop is running.” Copy that service address.
4. Open client/js/config.js. Replace the final empty string with the actual Render WebSocket address, for example `'wss://your-service-name.onrender.com'`. Use the domain Render assigned, without /health. Commit the change.
5. Under the GitHub repository's **Settings → Pages → Build and deployment**, choose **GitHub Actions**. Run “Publish EggDrop client” or push to main. GitHub gives you the public game URL.
6. Share the Pages URL. Inside a room, **Copy invite link** adds its six-character code as ?room=CODE and opens that room directly for guests.

The loader retries a waking server and offers a manual retry. A missing production address produces a configuration message. A service restart ends in-memory matches. The public directory, room code allocator and simulation currently run in a single process. Before deploying multiple instances, install shared Colyseus presence and matchmaking storage and move the code reservation into an atomic shared store. Test on the actual hosting plan before setting a public capacity expectation.

## Understanding the files

| File | Purpose |
|---|---|
| client/index.html | The loading screen, directory, shared room header, waiting room, arena and room chat. |
| client/style.css | Slate shell, fixed desktop ad rails, responsive layout, cards and buttons. Narrow windows use the center column. |
| client/js/config.js | Address of your game server. |
| client/js/main.js | Screen transitions, room membership, profiles, room controls, messages, loader and HUD. |
| client/js/network.js | Colyseus room browsing, creation and code-based joins. |
| client/js/input.js | Keyboard and touch input. Releases stop repeat steps. Focus changes clear held controls. |
| client/js/interpolate.js | Buffers server-confirmed one-tile moves and interpolates them on the display clock. |
| client/js/renderer.js | Strawberry Garden artwork, animated chickens and eggs, knockout poses and 50%-opacity ghosts. |
| client/assets/ | Original game sprite sheets, uploaded egg logo and uploaded loading MP4. |
| client/vendor/ | Bundled browser SDK matching the server and its license. |
| server/ | The complete server, including npm start, dependency lockfile and multiplayer load test. |

## Room and gameplay rules

Public waiting rooms show the host and occupied seats, including bots. Private waiting rooms can be joined by code or invite. Each of the four seats has its own color. Changing a name works in a waiting room or match. Host actions run on the server. If the host leaves, another human inherits the role. Room chat and the last 60 log entries are scoped to that game room.

Each room advances in 50 ms simulation ticks, with a three-second start countdown. The client sends controls only. Eggs explode after 60 ticks, can trigger each other, stop at rocks, and destroy the first hay bale in their path. A new chicken starts with one egg and one tile of reach. Each feather adds 5% of base speed, egg tiles add capacity and corn tiles add reach and a speed bonus. Power-ups reset each round. At two minutes, falling blocks begin sudden death. A blast knocks a chicken down for five seconds. It recovers on its tile unless another blast hits it or a standing opponent enters its tile. Falling blocks eliminate immediately. Ghosts cannot lay eggs. A deciding hit immediately ends the round. Replay returns the group to its waiting room.

## Run the multiplayer check

Start the local server. In a second terminal in server/, run `npm run test:load -- 25`. It opens 25 private rooms with four independent WebSocket clients each, readies them, starts all rounds and checks movement, eggs and results. Run it on your own test instance. The local result does not establish free-tier internet latency or a guaranteed frame rate.

## Hosting and framework documentation

- https://render.com/docs/web-services
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
- https://0-16-x.docs.colyseus.io/room/built-in/lobby
