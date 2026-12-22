<div align="center">

<img src="apps/web/public/icons/icon-192.png" width="96" alt="WASHLY icon">

# WASHLY

**Smart laundry, from your phone to the washing machine.**

Pick a washer, pay with credits, and follow your laundry in real time.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-1.3-14151a?logo=bun&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma-4169E1?logo=postgresql&logoColor=white)
![MQTT](https://img.shields.io/badge/MQTT-ESP8266-660066?logo=mqtt&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-test%20mode-635BFF?logo=stripe&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-1677FF?logo=pwa&logoColor=white)

[Screenshots](#-screenshots) · [Features](#-features) · [Architecture](#-architecture) · [Getting started](#-getting-started) · [Hardware](#-hardware)

</div>

---

## 📱 Screenshots

<table width="100%">
  <tr>
    <td width="25%" align="center"><img src="docs/screenshots/login.png" width="100%" alt="Sign in"><br><sub><b>Sign in</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/home.png" width="100%" alt="Home"><br><sub><b>Home</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/machines.png" width="100%" alt="Choose a washer"><br><sub><b>Choose a washer</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/program.png" width="100%" alt="Choose a program"><br><sub><b>Choose a program</b></sub></td>
  </tr>
  <tr>
    <td width="25%" align="center"><img src="docs/screenshots/washing.png" width="100%" alt="Washing"><br><sub><b>Washing</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/queue.png" width="100%" alt="Queue"><br><sub><b>Queue</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/wallet.png" width="100%" alt="Wallet"><br><sub><b>Wallet</b></sub></td>
    <td width="25%" align="center"><img src="docs/screenshots/profile.png" width="100%" alt="Profile"><br><sub><b>Profile</b></sub></td>
  </tr>
</table>

### iPad as the washing machine

<table width="100%">
  <tr>
    <td width="50%" align="center"><img src="docs/screenshots/ipad-idle.png" width="100%" alt="iPad display, idle"><br><sub><b>Ready</b></sub></td>
    <td width="50%" align="center"><img src="docs/screenshots/ipad-washing.png" width="100%" alt="iPad display, washing"><br><sub><b>Washing</b></sub></td>
  </tr>
</table>

<sub>The interface is in Thai. Screenshots use a demo account; the Washing and Queue views use simulated data.</sub>

## ✨ Features

| | |
|---|---|
| 🧺 **Book and wash** | Choose a washer and program; cancel within 60 seconds for a full refund |
| ⏱️ **Live status** | Countdown and progress streamed from the device over SSE |
| 👥 **Queue** | See your place in line; you get 3 minutes to start when it is your turn |
| 💳 **Wallet** | Top up with PromptPay through Stripe (test mode), 1 THB = 1 credit |
| ⭐ **Profile** | Photo, XP and levels |
| 📲 **PWA** | Installable, with a splash screen |

## 🏗 Architecture

```mermaid
flowchart LR
  Phone["📱 Member web app<br/>Next.js"] -- REST + SSE --> API["⚙️ API<br/>Elysia on Bun"]
  iPad["🖥 iPad display"] -- SSE --> API
  API --> DB[("PostgreSQL<br/>Prisma")]
  API -- PromptPay --> Stripe["Stripe"]
  API <-- MQTT --> Broker(["MQTT broker"])
  Broker <-- MQTT --> ESP["🔌 ESP8266<br/>state and timer"]
```

The ESP8266 owns the machine state and timer. Credits are held when a wash is requested and captured only after the device accepts the command.

| Path | Contents |
|---|---|
| `apps/web` | Next.js, Tailwind CSS, shadcn/ui, Redux Toolkit |
| `apps/api` | Elysia, Prisma, MQTT |
| `firmware` | ESP8266 (PlatformIO and Arduino IDE) |
| `infra` | Development database and MQTT broker, no Docker needed |
| `docs` | [Device protocol](docs/PROTOCOL.md) |

## 🚀 Getting started

Requires [Bun](https://bun.sh) 1.3 or newer.

**1. Install**

```powershell
bun install
```

**2. Configure** `apps/api/.env`

```env
DATABASE_URL=postgresql://washly:washly@localhost:5432/washly
JWT_SECRET=replace-with-a-long-random-string
MQTT_URL=mqtt://localhost:1883
# Optional: without it, top-ups are simulated
STRIPE_SECRET_KEY=sk_test_...
```

**3. Start the database** (keep it running)

```powershell
bun run db
```

**4. Create tables and sample data** (first time only, in a second terminal)

```powershell
cd apps/api; bun run db:push; bun run db:seed; cd ../..
```

**5. Start the services**, each in its own terminal

```powershell
bun run broker
```

```powershell
bun run api
```

```powershell
bun run web
```

Open <http://localhost:3000>.

| Demo account (local development only) | Password |
|---|---|
| `user@washly.local` | `user1234` |
| `admin@washly.local` | `admin1234` |

<details>
<summary><b>Optional API settings</b></summary>

| Variable | Purpose |
|---|---|
| `DEMO_SCALE` | Shortens wash times for demos, e.g. `0.05` |
| `QUEUE_CLAIM_SECONDS` | Time to start after your turn (default 180) |
| `CANCEL_GRACE_SECONDS` | Cancellation window (default 60) |
| `WEB_URL` | Base address used in iPad pairing links |
| `STRIPE_WEBHOOK_SECRET` | Verifies Stripe webhooks |

</details>

**Tests** (with the database running)

```powershell
bun run test
```

## 🔌 Hardware

```powershell
cd firmware/washly-esp8266; pio run -t upload
```

1. On first boot, join the `WASHLY-SETUP` Wi-Fi and open `192.168.4.1`.
2. Choose a 2.4 GHz network and set the MQTT host to your computer's LAN address.
3. Hold **FLASH** for 3 seconds at boot to forget the Wi-Fi.

No board? Use the software twin:

```powershell
bun run fake-device
```

> [!WARNING]
> Never run the software twin while the real board is on. Both answer commands and the state goes out of sync.

**Pair the iPad:** call `GET /api/machines/WM-001/simulator-link` as an admin and open the returned link on the iPad. Treat the link as a secret; `.../simulator-link/rotate` replaces it.

## 🚧 Known limitations

- After a brief network drop the app may keep showing the board as offline until the board restarts.
- Card payment is disabled for now.
- Queue notifications work only while the app is open.
- Full PWA support needs HTTPS.

## 🔒 Before going to production

- Change or remove the demo accounts and set a new `JWT_SECRET`.
- Use an MQTT broker with TLS and per-device permissions; the one in `infra` has no authentication.
- Configure the Stripe webhook and add live-key support (only test keys are accepted today).
- Replace the PromptPay, Visa and Mastercard marks with official brand assets.
