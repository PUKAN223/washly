# WASHLY MQTT Contract (v1)

Prefix: `washly/devices/{machine_id}/`

| Topic | Direction | QoS | Retain | Payload |
|---|---|---|---|---|
| `command`  | backend → device | 1 | no  | Command |
| `ack`      | device → backend | 1 | no  | Ack |
| `status`   | device → backend | 1 | yes | Status (published on every state change + every 5 s while WASHING) |
| `heartbeat`| device → backend | 0 | no  | `{machine_id, uptime, rssi, ts}` every 10 s |
| `presence` | device (LWT) | 1 | yes | `online` / `offline` |

Backend marks a machine OFFLINE when `presence=offline` or no heartbeat for 30 s.

## Command
```json
{ "command_id":"CMD-uuid", "machine_id":"WM-001", "action":"START|STOP|RESET|RESERVE",
  "booking_id":"BK-001", "program":"normal", "duration":2400 }
```
`booking_id` required for RESERVE/START. `duration` = seconds, required for START.

`booking_id` and `command_id` are at most 47 characters; the device rejects longer values.

## Ack
```json
{ "command_id":"CMD-uuid", "machine_id":"WM-001", "success":true, "state":"WASHING", "error":null }
```
A duplicate `command_id` is NOT executed again; the device re-sends the original ack.

## Status
```json
{ "machine_id":"WM-001","state":"WASHING","program":"normal","duration":2400,
  "remaining_time":1800,"progress":25,"booking_id":"BK-001","connected":true }
```

## Device transitions (device rejects anything else)
- IDLE --RESERVE--> RESERVED
- IDLE|RESERVED --START--> WASHING (booking_id required; must match if RESERVED)
- WASHING --STOP--> IDLE ; WASHING --timer--> COMPLETED
- COMPLETED|ERROR|RESERVED --RESET--> IDLE

Phase 1 skips the READY state (reserved for the payment-confirmed step in Phase 2).
