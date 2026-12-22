# WASHLY — Smart Laundry System

> Smart laundry management platform with remote machine control, real-time monitoring, booking, and digital wallet.

**Project Type:** Smart Laundry IoT Platform  
**Project Status:** Prototype Development  
**Primary Language:** Thai  
**Machine ID:** WM-001

---

# 1. Project Overview

WASHLY is a Smart Laundry Management System designed to modernize traditional self-service laundry operations.

The system allows users to:
- View available washing machines.
- Select washing programs.
- Book washing machines remotely.
- Start and monitor washing sessions.
- Manage digital credits through a wallet.
- Track machine status in real time.

The platform combines a Web Application, Cloud Backend, ESP8266 IoT Controller, and an iPad-based Washing Machine Simulator.

## 1.1 Core Concept

Users should be able to control and monitor a washing machine from anywhere with an Internet connection.

The ESP8266 is responsible for actual machine state and command execution. The Cloud Backend coordinates communication between the user application, machine controller, and simulator.

---

# 2. System Components

The system consists of four main components.

## 2.1 Member Application

A responsive Web Application for customers.

Main features:
- User authentication.
- Dashboard.
- Machine availability.
- Machine booking.
- Washing program selection.
- Digital wallet.
- Credit transaction history.
- Live washing session tracking.
- Booking history.

## 2.2 Cloud Backend

The central coordination layer.

Responsibilities:
- Authentication and authorization.
- User management.
- Machine management.
- Booking management.
- Queue management.
- Wallet and credit transactions.
- MQTT communication.
- Machine status synchronization.
- Device authentication.
- Command validation and tracking.

## 2.3 ESP8266 Controller

The physical IoT controller connected to the washing machine network.

Responsibilities:
- Wi-Fi discovery and connection.
- Wi-Fi credential provisioning.
- MQTT connection.
- Command reception.
- Command validation.
- Machine state management.
- Washing timer.
- Progress calculation.
- Heartbeat reporting.
- Reconnection handling.
- Error reporting.

The ESP8266 is the authoritative source of actual machine execution state.

## 2.4 iPad Washing Machine Simulator

An iPad Web Application displayed in Safari, preferably in full-screen mode.

Purpose:
- Simulate a physical washing machine control panel.
- Display the actual machine state.
- Show the selected washing program.
- Display remaining time.
- Display washing progress.
- Display connection status.

The simulator must not independently invent machine state. It must display state synchronized from the ESP8266 through the Cloud Backend.

---

# 3. System Architecture

## 3.1 Architecture Overview

```text
                 INTERNET
                    |
        +-----------------------+
        |     Cloud Backend     |
        |                       |
        | Authentication        |
        | Booking & Queue       |
        | Wallet                |
        | Machine Management    |
        | MQTT Integration      |
        +-----------------------+
             /           \
            /             \
       HTTPS              MQTT
          /                 \
+----------------+    +----------------+
|  Member App    |    |   ESP8266      |
|                |    |                |
| Mobile / Web   |    | IoT Controller |
+----------------+    +----------------+
                              |
                         Machine State
                              |
                       +--------------+
                       | iPad         |
                       | Simulator    |
                       +--------------+
```

## 3.2 Communication

| Source | Destination | Protocol |
|---|---|---|
| Member App | Cloud Backend | HTTPS |
| iPad Simulator | Cloud Backend | HTTPS / WebSocket |
| ESP8266 | MQTT Broker | MQTT |
| Cloud Backend | MQTT Broker | MQTT |
| ESP8266 | Cloud Backend | MQTT |

The ESP8266 must establish an outbound connection to the Cloud/MQTT infrastructure.

Do not expose the ESP8266 directly to the public Internet.

No router port forwarding should be required.

## 3.3 Important Architecture Rules

1. The Cloud Backend manages application and business logic.
2. The ESP8266 executes machine commands.
3. The ESP8266 is authoritative for actual machine execution state.
4. The iPad Simulator displays synchronized machine state.
5. The Member App must not communicate directly with the ESP8266.
6. All machine commands must be authenticated and validated.
7. Machine state must remain consistent across all clients.

---

# 4. Wi-Fi Provisioning and Auto Discovery

## 4.1 Objective

The ESP8266 should automatically discover available Wi-Fi networks and reconnect to a previously configured network.

The system should minimize manual configuration.

## 4.2 Startup Flow

```text
BOOT
  |
  v
INITIALIZE ESP8266
  |
  v
SCAN AVAILABLE SSIDs
  |
  v
CHECK SAVED CREDENTIALS
  |
  +---- Saved Network Found
  |          |
  |          v
  |     AUTO CONNECT
  |          |
  |          +---- Success ---> CONNECT MQTT
  |          |
  |          +---- Failed ----> RETRY
  |
  +---- No Saved Network
             |
             v
       START SETUP AP
             |
             v
       WASHLY-SETUP
             |
             v
       OPEN SETUP PAGE
             |
             v
       SELECT SSID
             |
             v
       ENTER PASSWORD
             |
             v
       CONNECT AND VERIFY
             |
             v
       SAVE CREDENTIALS
             |
             v
       CONNECT MQTT
```

## 4.3 Wi-Fi Setup Interface

Default setup network:

```text
SSID: WASHLY-SETUP
Address: 192.168.4.1
```

The setup interface should provide:

- Scan Wi-Fi networks.
- Display SSID.
- Display signal strength.
- Indicate secured/open networks.
- Select Wi-Fi network.
- Enter password.
- Test connection.
- Save configuration.
- Display connection status.

## 4.4 Auto Reconnection

When Wi-Fi disconnects:

1. Attempt to reconnect to the saved SSID.
2. Retry using an increasing delay.
3. Do not erase saved credentials automatically.
4. If the network cannot be recovered, enter provisioning mode according to the configured recovery policy.
5. Reconnect to MQTT after Internet connectivity returns.

## 4.5 Technical Notes

- ESP8266 supports 2.4 GHz Wi-Fi only.
- It does not support 5 GHz Wi-Fi.
- Store credentials using EEPROM or LittleFS.
- Never expose stored Wi-Fi passwords in public API responses.
- Consider a physical reset button to clear Wi-Fi configuration.
- Keep Wi-Fi provisioning available only to authorized setup users when possible.

---

# 5. Machine State Management

## 5.1 Machine States

| State | Description |
|---|---|
| IDLE | Machine is available |
| RESERVED | Machine has been booked |
| READY | Machine is ready to start |
| WASHING | Washing process is active |
| COMPLETED | Washing is finished |
| ERROR | Machine has encountered an error |
| OFFLINE | Machine cannot communicate |

## 5.2 State Transition

```text
IDLE
 |
 v
RESERVED
 |
 v
READY
 |
 v
WASHING
 |
 v
COMPLETED
 |
 v
IDLE
```

ERROR and OFFLINE must be handled as exceptional states.

The ESP8266 must reject invalid state transitions.

For example:
- Cannot start an already running machine.
- Cannot start a machine that is offline.
- Cannot execute the same start command twice.
- Cannot start without a valid booking.
- Cannot accept a command intended for another machine.

## 5.3 Machine Status Data

Example:

```json
{
  "machine_id": "WM-001",
  "state": "WASHING",
  "program": "normal",
  "duration": 2400,
  "remaining_time": 1800,
  "progress": 25,
  "booking_id": "BK-001",
  "connected": true
}
```

---

# 6. Washing Programs

Initial supported programs:

| Program | Duration | Description |
|---|---:|---|
| Quick Wash | 20 min | Fast washing |
| Normal Wash | 40 min | Standard washing |
| Heavy Wash | 60 min | Heavy washing |
| Delicate | 30 min | Gentle washing |

Durations and prices must be configurable through backend settings.

The prototype may use simulated durations.

---

# 7. Member Application UX/UI

## 7.1 Design Direction

Brand: WASHLY

Design style:
- Modern.
- Minimal.
- Clean.
- Smart Home inspired.
- Fintech inspired.
- Mobile-first.
- Spacious layout.
- Rounded cards.
- Clear status indicators.

## 7.2 Color Palette

| Token | Color |
|---|---|
| Primary | #1677FF |
| Secondary | #55B5FF |
| Background | #F1F7FF |
| Surface | #FFFFFF |
| Text | #172B4D |

## 7.3 Navigation

Bottom navigation:

1. Home
2. Booking
3. Wallet
4. Profile

## 7.4 Home Dashboard

Display:
- Available credits.
- Active washing session.
- Available machine count.
- Booking shortcut.
- Recent booking.
- Machine status.

## 7.5 Machine Selection

Each machine card should display:

- Machine ID.
- Capacity.
- Machine status.
- Estimated availability.
- Booking availability.

Prototype machine:

`WM-001`

The system should support adding more machines later.

## 7.6 Program Selection

Display washing program cards with:

- Program name.
- Duration.
- Price.
- Description.
- Suitable laundry type.

## 7.7 Booking Confirmation

Before confirming, show:

- Machine ID.
- Selected program.
- Estimated duration.
- Price.
- Current wallet balance.
- Balance after booking.

Require explicit user confirmation.

## 7.8 Live Tracking

Display:
- Current machine state.
- Selected program.
- Remaining time.
- Progress bar.
- Machine connection status.
- Estimated completion time.

---

# 8. iPad Washing Machine Simulator

## 8.1 Objective

The iPad should simulate a physical washing machine display.

It should not look like a generic administration dashboard.

## 8.2 Display Elements

- WASHLY branding.
- Machine ID.
- Connection status.
- Current machine state.
- Selected washing program.
- Countdown timer.
- Progress indicator.
- Completion notification.
- Error indication.

## 8.3 Simulator States

| State | Display |
|---|---|
| IDLE | Ready to use |
| RESERVED | Machine reserved |
| READY | Waiting to start |
| WASHING | Washing animation and countdown |
| COMPLETED | Washing completed |
| ERROR | Error message |
| OFFLINE | Connection lost |

## 8.4 URL

```text
/simulator/WM-001
```

The simulator must receive live machine updates from the backend.

---

# 9. ESP8266 Firmware

## 9.1 Responsibilities

- Wi-Fi scanning.
- Wi-Fi provisioning.
- Wi-Fi reconnection.
- MQTT connection.
- Device authentication.
- Command reception.
- Command validation.
- Machine state management.
- Timer management.
- Status publishing.
- Heartbeat publishing.

## 9.2 Suggested Libraries

| Library | Purpose |
|---|---|
| ESP8266WiFi | Wi-Fi connectivity |
| WiFiManager | Wi-Fi provisioning |
| PubSubClient | MQTT |
| ArduinoJson | JSON serialization |
| LittleFS / EEPROM | Persistent configuration |

Note: ESP8266 does not support the ESP32 Preferences API. Use EEPROM or LittleFS for persistent settings.

## 9.3 MQTT Topics

Example topic structure:

```text
washly/devices/WM-001/command
washly/devices/WM-001/status
washly/devices/WM-001/heartbeat
washly/devices/WM-001/ack
```

Commands:

```json
{
  "command_id": "CMD-001",
  "machine_id": "WM-001",
  "action": "START",
  "booking_id": "BK-001",
  "program": "normal",
  "duration": 2400
}
```

Acknowledgement:

```json
{
  "command_id": "CMD-001",
  "success": true,
  "state": "WASHING"
}
```

## 9.4 Command Reliability

- Use unique command IDs.
- Prevent duplicate command execution.
- Validate machine ID.
- Validate machine state.
- Send acknowledgements.
- Handle MQTT reconnection.
- Publish machine status after state changes.
- Use a safe timeout policy.

## 9.5 Timer Management

The ESP8266 should manage the washing timer.

Do not depend on the iPad or browser timer as the authoritative timer.

The timer should continue while the iPad is disconnected.

Use non-blocking timing logic such as `millis()` instead of long blocking delays.

For real hardware, consider persistent recovery after controller restart.

---

# 10. Cloud Backend

## 10.1 Responsibilities

- User authentication.
- Machine registry.
- Booking.
- Queue.
- Wallet.
- Credit transactions.
- MQTT integration.
- Command tracking.
- Machine status.
- Device connection monitoring.

## 10.2 Suggested API

### Authentication

```text
POST /api/auth/login
POST /api/auth/register
POST /api/auth/logout
```

### Machine

```text
GET /api/machines
GET /api/machines/:id
GET /api/machines/:id/status
```

### Booking

```text
POST /api/bookings
GET /api/bookings
GET /api/bookings/:id
POST /api/bookings/:id/cancel
```

### Machine Commands

```text
POST /api/machines/:id/start
POST /api/machines/:id/stop
POST /api/machines/:id/reset
```

### Wallet

```text
GET /api/wallet
GET /api/wallet/transactions
POST /api/wallet/topup/mock
```

### Simulator

```text
GET /api/simulator/:machineId
```

---

# 11. Wallet and Booking Logic

## 11.1 Wallet

The prototype should support:
- Current balance.
- Mock top-up.
- Transaction history.
- Credit deduction.
- Refunds.

## 11.2 Transaction Safety

Do not deduct credits multiple times when a command is retried.

Recommended flow:

1. Validate user balance.
2. Reserve credits transactionally.
3. Create booking.
4. Send command to ESP8266.
5. Wait for machine acknowledgement.
6. Capture credits according to the booking policy.
7. Release or refund reserved credits if the machine cannot start.

All wallet changes must be atomic and idempotent.

## 11.3 Booking Queue

The prototype should support:
- Direct booking if available.
- Queue if the machine is occupied.
- Queue position.
- Automatic notification when available.
- Booking cancellation.

---

# 12. Technology Stack

## Frontend

- Next.js
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide Icons
- Redux Toolkit or another suitable state management solution

## Backend

- Node.js
- ElysiaJS
- TypeScript
- Prisma ORM
- PostgreSQL

## IoT

- ESP8266
- Arduino C++
- MQTT
- Wi-Fi

## Communication

- HTTPS
- MQTT over TLS
- WebSocket or Server-Sent Events for live frontend updates

## Deployment

- Frontend: Vercel or equivalent.
- Backend: Internet-accessible server.
- Database: PostgreSQL.
- MQTT: Managed MQTT broker or self-hosted broker.

---

# 13. Security and Reliability

The system must implement:

- User authentication.
- Role-based authorization.
- Device authentication.
- Unique device credentials.
- MQTT topic access control.
- TLS where supported.
- Command ID and idempotency.
- Input validation.
- Wallet transaction safety.
- Device heartbeat.
- Offline detection.
- Reconnection handling.
- Secure Wi-Fi credential storage.

Never expose device credentials or Wi-Fi passwords to the Member App.

Never allow an unauthenticated user to issue machine commands.

---

# 14. Prototype Development Priorities

## P0 — Core Prototype

- [ ] Member App UI.
- [ ] Machine selection.
- [ ] Washing program selection.
- [ ] Booking flow.
- [ ] ESP8266 Wi-Fi connection.
- [ ] Automatic Wi-Fi scanning.
- [ ] Wi-Fi provisioning page.
- [ ] MQTT connection.
- [ ] Machine command execution.
- [ ] Machine status synchronization.
- [ ] iPad Simulator.
- [ ] Countdown timer.
- [ ] Live status updates.

## P1 — Business Logic

- [ ] User authentication.
- [ ] Wallet.
- [ ] Mock top-up.
- [ ] Credit transactions.
- [ ] Booking history.
- [ ] Queue management.
- [ ] Cancellation.
- [ ] Refund logic.
- [ ] Device monitoring.

## P2 — Advanced Features

- [ ] Multiple machines.
- [ ] Push notifications.
- [ ] Real payment integration.
- [ ] Analytics dashboard.
- [ ] Admin management.
- [ ] Machine maintenance.
- [ ] Advanced error monitoring.

---

# 15. Acceptance Criteria

The prototype is considered functional when:

1. A user can log in.
2. A user can view their wallet balance.
3. A user can perform a mock top-up.
4. A user can select a machine.
5. A user can select a washing program.
6. A user can confirm a booking.
7. The Cloud Backend sends a command to the ESP8266.
8. The ESP8266 receives and validates the command.
9. The ESP8266 updates its machine state.
10. The iPad Simulator displays the updated state.
11. The timer and progress update correctly.
12. The Member App receives live updates.
13. The machine can reconnect after Wi-Fi interruption.
14. Duplicate commands do not cause duplicate execution.
15. Duplicate requests do not cause duplicate credit deductions.

---

# 16. Important Engineering Decisions

- Cloud Backend is the central coordination point.
- ESP8266 is the authority for physical machine execution state.
- iPad is a display/simulator, not a machine controller.
- Member App must work from external networks.
- ESP8266 must establish outbound connections.
- MQTT is the preferred device communication protocol.
- Wi-Fi credentials should be configurable without reflashing firmware.
- Auto-discovery should scan nearby 2.4 GHz Wi-Fi networks.
- Previously saved credentials should be tried automatically.
- New networks require password input when protected.
- Wi-Fi failure must not erase existing configuration.
- Machine timer must not depend on the browser remaining open.

---

# 17. Development Philosophy

WASHLY should be developed as a real IoT product prototype rather than a collection of disconnected mock screens.

Prioritize:
1. Correct system architecture.
2. Reliable machine communication.
3. Consistent machine state.
4. Good user experience.
5. Secure transaction handling.
6. Extensibility for multiple machines.

The initial prototype should be simple enough to demonstrate reliably, while preserving an architecture that can evolve into a real Smart Laundry platform.

**Primary Goal:** A user can book and start a washing machine remotely, while an actual ESP8266 receives the command and the iPad simulator reflects the machine's real execution state.
