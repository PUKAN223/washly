// Software twin of the ESP8266 firmware (same state machine) for testing without hardware.
import mqtt from "mqtt";
const ID = process.env.MACHINE_ID ?? "WM-001";
const base = `washly/devices/${ID}`;
const c = mqtt.connect(process.env.MQTT_URL ?? "mqtt://localhost:1883", {
  clientId: `dev-${ID}`, will: { topic: `${base}/presence`, payload: "offline", qos: 1, retain: true },
});
let s = { state: "IDLE", program: null as string | null, duration: 0, booking_id: null as string | null };
let endAt = 0;
const seen = new Map<string, any>(); // command_id -> ack (dedupe)
const pub = (t: string, o: unknown, retain = false) => c.publish(`${base}/${t}`, typeof o === "string" ? o : JSON.stringify(o), { qos: 1, retain });
const remaining = () => (s.state === "WASHING" ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : 0);
const status = () => ({
  machine_id: ID, ...s, remaining_time: remaining(),
  progress: s.state === "WASHING" && s.duration ? Math.round(100 * (1 - remaining() / s.duration)) : s.state === "COMPLETED" ? 100 : 0,
  connected: true,
});
const pubStatus = () => pub("status", status(), true);

c.on("connect", () => { pub("presence", "online", true); c.subscribe(`${base}/command`, { qos: 1 }); pubStatus(); });
c.on("message", (_t, buf) => {
  let m: any; try { m = JSON.parse(buf.toString()); } catch { return; }
  if (m.machine_id !== ID || !m.command_id) return;
  if (seen.has(m.command_id)) { pub("ack", seen.get(m.command_id)); return; } // duplicate: re-ack only
  let err: string | null = null;
  switch (m.action) {
    case "RESERVE":
      if (s.state !== "IDLE") err = "not idle"; else if (!m.booking_id) err = "booking required";
      else { s = { ...s, state: "RESERVED", booking_id: m.booking_id }; } break;
    case "START":
      if (!["IDLE", "RESERVED"].includes(s.state)) err = `cannot start from ${s.state}`;
      else if (!m.booking_id) err = "booking required";
      else if (s.state === "RESERVED" && s.booking_id !== m.booking_id) err = "booking mismatch";
      else if (!(m.duration > 0)) err = "bad duration";
      else { s = { state: "WASHING", program: m.program, duration: m.duration, booking_id: m.booking_id }; endAt = Date.now() + m.duration * 1000; } break;
    case "STOP": if (s.state !== "WASHING") err = "not washing"; else s = { state: "IDLE", program: null, duration: 0, booking_id: null }; break;
    case "RESET": if (!["COMPLETED", "ERROR", "RESERVED"].includes(s.state)) err = `cannot reset from ${s.state}`; else s = { state: "IDLE", program: null, duration: 0, booking_id: null }; break;
    default: err = "unknown action";
  }
  const ack = { command_id: m.command_id, machine_id: ID, success: !err, state: s.state, error: err };
  seen.set(m.command_id, ack); if (seen.size > 16) seen.delete(seen.keys().next().value!);
  pub("ack", ack); pubStatus();
});
setInterval(() => {
  if (s.state === "WASHING" && Date.now() >= endAt) { s.state = "COMPLETED"; pubStatus(); }
  else if (s.state === "WASHING") pubStatus();
}, 1000);
setInterval(() => pub("heartbeat", { machine_id: ID, uptime: Math.round(process.uptime()), rssi: -55, ts: Date.now() }), 10000);
console.log(`[fake-device] ${ID} up`);
