# BROOKLYN & LOGAN: HYPER CLASH!

A Neo Geo / Marvel vs. Capcom–inspired 2D browser fighting game starring **Brooklyn** (Fairies & Unicorns), **Logan** (Robots & Dinosaurs), and **Colin** (Psychedelic Cyborg Electromagnetic Waves), ready to host on **brooklynlogan.com**.

## Controls (2 Players on One Keyboard!)

| Action | Player 1 (Left) | Player 2 (Right) |
| --- | --- | --- |
| **Jump (Up)** | `W` | `I` |
| **Crouch (Down)** | `S` | `K` |
| **Move Left / Right** | `A` / `D` | `J` / `L` |
| **Punch** | `C` *(backup: `Q`)* | `.` *(backup: `O`)* |
| **Kick** | `V` *(backup: `E`)* | `/` *(backup: `P`)* |
| **Block** | Hold **Away** from opponent | Hold **Away** from opponent |
| **Special Move 1** | **Forward + Punch** *(25% Energy)* | **Forward + Punch** *(25% Energy)* |
| **Special Move 2** | **Down/Forward + Kick** *(25% Energy)* | **Down/Forward + Kick** *(25% Energy)* |
| **SPECTACULAR HYPER COMBO** | **`C` + `V` Together** at **100% Energy!** | **`.` + `/` Together** at **100% Energy!** |

> **Why Left Ctrl + Left Alt instead of Windows key?**
> Windows intercepts the `Windows` key at the OS level to open the Start Menu and cannot be blocked by a web browser. You can also remap any key live inside the in-game **CONTROLS** menu!

## Running Locally

Because the game uses ES modules (`type="module"`), serve the folder with any static web server:

```bash
npx serve .
# or
python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

## Hosting on `brooklynlogan.com` (Free & Easy)

Since this is a pure static HTML/CSS/JS app with zero build dependencies, you can host it for free in ~2 minutes:

### Option A: Cloudflare Pages (Recommended)
1. Push this folder to a GitHub repo (or drag-and-drop the folder directly in the Cloudflare Dashboard under **Workers & Pages -> Create -> Pages -> Direct Upload**).
2. In your Cloudflare Pages project, open **Custom domains** and add `brooklynlogan.com` (and `www.brooklynlogan.com`).
3. Point your domain's DNS records as instructed by Cloudflare — HTTPS is enabled automatically!

### Option B: Netlify Drop
1. Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drag this entire folder onto the page.
2. Go to **Domain management -> Add custom domain** and enter `brooklynlogan.com`.
3. Update your registrar's DNS A/CNAME records to point to Netlify.
