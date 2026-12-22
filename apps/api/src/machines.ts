import mqtt from "mqtt";
import { randomUUID } from "node:crypto";

export type MachineStatus = {
  machine_id: string; state: string; program: string | null; duration: number;
  remaining_time: number; progress: number; booking_id: string | null; connected: boolean;
};
type Ack = { command_id: string; machine_id: string; success: boolean; state: string; error?: string | null };

const HEARTBEAT_TIMEOUT_MS = 30_000;
const ACK_TIMEOUT_MS = 10_000;

const blank = (id: string): MachineStatus => ({
  machine_id: id, state: "OFFLINE", program: null, duration: 0, remaining_time: 0,
  progress: 0, booking_id: null, connected: false,
});

export class MachineHub {
  machines = new Map<string, MachineStatus>();
  lastSeen = new Map<string, number>();
  offline = new Set<string>(); // devices whose LWT/presence says offline
  pending = new Map<string, (a: Ack) => void>();
  listeners = new Set<(s: MachineStatus) => void>();
  client: mqtt.MqttClient;

  constructor(url: string, known: string[]) {
    known.forEach((id) => this.machines.set(id, blank(id)));
    this.client = mqtt.connect(url, { clientId: `washly-api-${randomUUID().slice(0, 8)}`, reconnectPeriod: 2000 });
    this.client.on("connect", () => {
      console.log("[mqtt] connected");
      this.client.subscribe(["washly/devices/+/status", "washly/devices/+/ack", "washly/devices/+/heartbeat", "washly/devices/+/presence"], { qos: 1 });
    });
    this.client.on("error", (e) => console.error("[mqtt]", e.message));
    this.client.on("message", (topic, buf, packet) => this.onMessage(topic, buf.toString(), packet.retain));
    setInterval(() => this.checkOffline(), 5000);
  }

  private onMessage(topic: string, raw: string, retained: boolean) {
    const [, , id, kind] = topic.split("/");
    if (!id || !this.machines.has(id)) return; // unknown devices ignored (device registry)
    if (kind === "presence") {
      if (raw === "offline") { this.offline.add(id); this.setOffline(id); }
      else { this.offline.delete(id); this.lastSeen.set(id, Date.now()); }
      return;
    }
    let msg: any;
    try { msg = JSON.parse(raw); } catch { return; }
    if (msg.machine_id !== id) return;
    // A retained status of a dead device must not make it look online (topic order is not guaranteed).
    if (retained && this.offline.has(id)) { this.update({ ...msg, state: "OFFLINE", connected: false }); return; }
    this.offline.delete(id);
    this.lastSeen.set(id, Date.now());
    if (kind === "status") this.update({ ...msg, connected: true });
    else if (kind === "ack") { this.pending.get(msg.command_id)?.(msg); this.pending.delete(msg.command_id); }
  }

  private update(s: MachineStatus) {
    this.machines.set(s.machine_id, s);
    this.listeners.forEach((l) => l(s));
  }
  private setOffline(id: string) {
    const cur = this.machines.get(id)!;
    if (cur.state === "OFFLINE") return;
    // Keep last known timer data; flag as offline. ESP stays authoritative once it returns.
    this.update({ ...cur, state: "OFFLINE", connected: false });
  }
  private checkOffline() {
    for (const [id, t] of this.lastSeen) if (Date.now() - t > HEARTBEAT_TIMEOUT_MS) this.setOffline(id);
  }

  /** Publish a command and wait for the device ack. Pass a stable command_id to retry safely. */
  async send(machine_id: string, body: Record<string, unknown>, command_id = `CMD-${randomUUID()}`): Promise<Ack> {
    const m = this.machines.get(machine_id);
    if (!m) throw new Error("unknown machine");
    if (!m.connected) throw new Error("machine offline");
    const ack = new Promise<Ack>((resolve, reject) => {
      this.pending.set(command_id, resolve);
      setTimeout(() => { if (this.pending.delete(command_id)) reject(new Error("ack timeout")); }, ACK_TIMEOUT_MS);
    });
    this.client.publish(`washly/devices/${machine_id}/command`, JSON.stringify({ command_id, machine_id, ...body }), { qos: 1 });
    return ack;
  }
}
