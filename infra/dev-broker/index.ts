// Dev-only MQTT broker (no Docker needed). Production: Mosquitto/EMQX with TLS + per-device ACL.
import Aedes from "aedes";
import { createServer } from "node:net";

const aedes = await Aedes.createBroker();
const port = Number(process.env.MQTT_PORT ?? 1883);
createServer(aedes.handle).listen(port, () => console.log(`[broker] MQTT on :${port}`));
aedes.on("client", (c) => console.log("[broker] connect", c.id));
aedes.on("clientDisconnect", (c) => console.log("[broker] disconnect", c.id));
