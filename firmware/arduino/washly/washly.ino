// GENERATED copy of firmware/washly-esp8266/src/main.cpp for Arduino IDE. Edit the original.
// WASHLY ESP8266 controller — authoritative machine state + timer (see docs/PROTOCOL.md)
#include <Arduino.h>
#include <ESP8266WiFi.h>
#include <WiFiManager.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <LittleFS.h>
#include "config.h"

enum State { IDLE, RESERVED, WASHING, COMPLETED, ERROR_ };
static const char* STATE_NAME[] = {"IDLE", "RESERVED", "WASHING", "COMPLETED", "ERROR"};

struct Machine {
  State state = IDLE;
  char program[16] = "";
  char booking[48] = "";       // backend ids are 36-char UUIDs
  uint32_t duration = 0;      // seconds
  uint32_t remainingAtSync = 0;
  uint32_t syncMs = 0;        // millis() when remainingAtSync was captured
} m;

struct Ack { char id[48]; String json; };
static Ack seen[16];
static uint8_t seenNext = 0;

char mqttHost[64] = DEFAULT_MQTT_HOST, mqttPort[8] = DEFAULT_MQTT_PORT, mqttUser[32] = "", mqttPass[48] = "";
String tCmd, tAck, tStatus, tHb, tPresence;
WiFiClient net;
PubSubClient mqtt(net);
// Globals: the setup portal is NON-BLOCKING so the wash timer keeps running while Wi-Fi is down.
WiFiManager wm;
WiFiManagerParameter pHost("host", "MQTT host", "", 63), pPort("port", "MQTT port", "", 7),
                     pUser("user", "MQTT user", "", 31), pPass("pass", "MQTT password", "", 47, "type='password'");
uint32_t wifiLostAt = 0;
uint32_t lastHb = 0, lastStatus = 0, lastSave = 0, mqttRetryAt = 0, mqttBackoff = MQTT_RETRY_MIN_MS;

uint32_t remaining() {
  if (m.state != WASHING) return 0;
  uint32_t el = (millis() - m.syncMs) / 1000;   // unsigned math survives millis() rollover
  return el >= m.remainingAtSync ? 0 : m.remainingAtSync - el;
}

// ---------- persistence (LittleFS) ----------
void saveState() {
  JsonDocument d;
  d["state"] = (int)m.state; d["program"] = m.program; d["booking"] = m.booking;
  d["duration"] = m.duration; d["remaining"] = remaining();
  JsonArray ids = d["seen"].to<JsonArray>();
  for (uint8_t i = 0; i < 16; i++) { const Ack& a = seen[(seenNext + i) % 16]; if (a.id[0]) { JsonObject o = ids.add<JsonObject>(); o["id"] = a.id; o["ack"] = a.json; } }
  File f = LittleFS.open("/state.json", "w"); if (f) { serializeJson(d, f); f.close(); }
  lastSave = millis();
}
void loadState() {
  File f = LittleFS.open("/state.json", "r"); if (!f) return;
  JsonDocument d; if (deserializeJson(d, f)) { f.close(); return; } f.close();
  m.state = (State)(int)d["state"]; m.duration = d["duration"];
  strlcpy(m.program, d["program"] | "", sizeof m.program); strlcpy(m.booking, d["booking"] | "", sizeof m.booking);
  m.remainingAtSync = d["remaining"]; m.syncMs = millis();
  for (JsonObject o : d["seen"].as<JsonArray>()) {
    strlcpy(seen[seenNext].id, o["id"] | "", sizeof seen[0].id); seen[seenNext].json = o["ack"] | ""; seenNext = (seenNext + 1) % 16;
  }
  if (m.state == WASHING && m.remainingAtSync == 0) m.state = COMPLETED;
}
void saveConfig() {
  JsonDocument d; d["host"] = mqttHost; d["port"] = mqttPort; d["user"] = mqttUser; d["pass"] = mqttPass;
  File f = LittleFS.open("/config.json", "w"); if (f) { serializeJson(d, f); f.close(); }
}
void loadConfig() {
  File f = LittleFS.open("/config.json", "r"); if (!f) return;
  JsonDocument d; if (!deserializeJson(d, f)) {
    strlcpy(mqttHost, d["host"] | DEFAULT_MQTT_HOST, sizeof mqttHost); strlcpy(mqttPort, d["port"] | DEFAULT_MQTT_PORT, sizeof mqttPort);
    strlcpy(mqttUser, d["user"] | "", sizeof mqttUser); strlcpy(mqttPass, d["pass"] | "", sizeof mqttPass);
  }
  f.close();
}

// ---------- publishing ----------
void publishStatus() {
  if (!mqtt.connected()) return;
  JsonDocument d;
  uint32_t rem = remaining();
  d["machine_id"] = MACHINE_ID; d["state"] = STATE_NAME[m.state];
  if (m.program[0]) d["program"] = m.program; else d["program"] = nullptr;
  if (m.booking[0]) d["booking_id"] = m.booking; else d["booking_id"] = nullptr;
  d["duration"] = m.duration; d["remaining_time"] = rem;
  d["progress"] = m.state == COMPLETED ? 100 : (m.state == WASHING && m.duration ? (int)(100UL * (m.duration - rem) / m.duration) : 0);
  d["connected"] = true;
  char buf[320]; size_t n = serializeJson(d, buf, sizeof buf);
  mqtt.publish(tStatus.c_str(), (const uint8_t*)buf, n, true);
  lastStatus = millis();
}
void publishAck(const String& json) { mqtt.publish(tAck.c_str(), json.c_str()); }

void setMotor(bool on) { digitalWrite(MOTOR_PIN, on ? LOW : HIGH); }

void enter(State s) { m.state = s; setMotor(s == WASHING); saveState(); }

// ---------- command handling ----------
void onCommand(char* topic, byte* payload, unsigned int len) {
  JsonDocument d;
  if (deserializeJson(d, payload, len)) return;
  const char* cid = d["command_id"]; const char* mid = d["machine_id"]; const char* act = d["action"];
  if (!cid || !mid || !act || strcmp(mid, MACHINE_ID) != 0) return;   // not for us

  for (auto& s : seen) if (s.id[0] && strcmp(s.id, cid) == 0) { publishAck(s.json); return; }  // duplicate => re-ack, never re-execute

  const char* err = nullptr;
  const char* booking = d["booking_id"] | "";
  if (strlen(booking) >= sizeof m.booking) { err = "booking id too long"; }   // never truncate ids
  else
  if (!strcmp(act, "RESERVE")) {
    if (m.state != IDLE) err = "not idle"; else if (!*booking) err = "booking required";
    else { strlcpy(m.booking, booking, sizeof m.booking); enter(RESERVED); }
  } else if (!strcmp(act, "START")) {
    uint32_t dur = d["duration"] | 0;
    if (m.state != IDLE && m.state != RESERVED) err = "invalid state";
    else if (!*booking) err = "booking required";
    else if (m.state == RESERVED && strcmp(m.booking, booking)) err = "booking mismatch";
    else if (dur == 0) err = "bad duration";
    else {
      strlcpy(m.booking, booking, sizeof m.booking); strlcpy(m.program, d["program"] | "", sizeof m.program);
      m.duration = dur; m.remainingAtSync = dur; m.syncMs = millis(); enter(WASHING);
    }
  } else if (!strcmp(act, "STOP")) {
    if (m.state != WASHING) err = "not washing";
    else { m.program[0] = m.booking[0] = 0; m.duration = 0; enter(IDLE); }
  } else if (!strcmp(act, "RESET")) {
    if (m.state != COMPLETED && m.state != ERROR_ && m.state != RESERVED) err = "invalid state";
    else { m.program[0] = m.booking[0] = 0; m.duration = 0; enter(IDLE); }
  } else err = "unknown action";

  JsonDocument a; a["command_id"] = cid; a["machine_id"] = MACHINE_ID; a["success"] = (err == nullptr);
  a["state"] = STATE_NAME[m.state]; if (err) a["error"] = err; else a["error"] = nullptr;
  String out; serializeJson(a, out);
  strlcpy(seen[seenNext].id, cid, sizeof seen[0].id); seen[seenNext].json = out; seenNext = (seenNext + 1) % 16;
  saveState();
  publishAck(out); publishStatus();
}

// ---------- connectivity ----------
void mqttTick() {
  if (mqtt.connected()) { mqtt.loop(); return; }
  if (WiFi.status() != WL_CONNECTED || (int32_t)(millis() - mqttRetryAt) < 0) return;
  String cid = String("washly-") + MACHINE_ID;
  bool ok = mqtt.connect(cid.c_str(), mqttUser[0] ? mqttUser : nullptr, mqttUser[0] ? mqttPass : nullptr,
                         tPresence.c_str(), 1, true, "offline");
  if (ok) {
    mqttBackoff = MQTT_RETRY_MIN_MS;
    mqtt.publish(tPresence.c_str(), "online", true);
    mqtt.subscribe(tCmd.c_str(), 1);
    publishStatus();
    Serial.println("[mqtt] connected");
  } else {
    mqttRetryAt = millis() + mqttBackoff;                       // exponential backoff, creds never erased
    mqttBackoff = min<uint32_t>(mqttBackoff * 2, MQTT_RETRY_MAX_MS);
  }
}

void onPortalSave() {
  strlcpy(mqttHost, pHost.getValue(), sizeof mqttHost); strlcpy(mqttPort, pPort.getValue(), sizeof mqttPort);
  strlcpy(mqttUser, pUser.getValue(), sizeof mqttUser); strlcpy(mqttPass, pPass.getValue(), sizeof mqttPass);
  saveConfig(); mqtt.disconnect(); mqtt.setServer(mqttHost, atoi(mqttPort)); mqttRetryAt = millis();
}

// Recovery policy: keep retrying the saved network; after 5 minutes offline also open WASHLY-SETUP.
// Saved credentials are never erased automatically.
void wifiTick() {
  wm.process();
  if (WiFi.status() == WL_CONNECTED) { wifiLostAt = 0; return; }
  // never configured: there is nothing to retry, so keep the setup portal available
  if (!wm.getWiFiIsSaved() && !wm.getConfigPortalActive()) { wm.startConfigPortal(SETUP_AP_NAME); return; }
  if (!wifiLostAt) wifiLostAt = millis();
  else if (millis() - wifiLostAt > 300000UL && !wm.getConfigPortalActive()) { wm.startConfigPortal(SETUP_AP_NAME); wifiLostAt = millis(); }
}

void setup() {
  Serial.begin(115200);
  pinMode(MOTOR_PIN, OUTPUT); setMotor(false);
  pinMode(0, INPUT_PULLUP);                                      // FLASH button
  LittleFS.begin(); loadConfig(); loadState();
  if (m.state == WASHING) setMotor(true);                        // resume after power loss

  if (digitalRead(0) == LOW) {                                   // hold FLASH at boot 3s => forget Wi-Fi
    delay(3000); if (digitalRead(0) == LOW) { wm.resetSettings(); Serial.println("wifi reset"); }
  }
  pHost.setValue(mqttHost, 63); pPort.setValue(mqttPort, 7); pUser.setValue(mqttUser, 31); pPass.setValue(mqttPass, 47);
  wm.addParameter(&pHost); wm.addParameter(&pPort); wm.addParameter(&pUser); wm.addParameter(&pPass);
  wm.setSaveParamsCallback(onPortalSave);
  wm.setConfigPortalBlocking(false);
  wm.setConfigPortalTimeout(180);
  wm.setConnectTimeout(20);
  WiFi.persistent(true); WiFi.setAutoReconnect(true);
  wm.autoConnect(SETUP_AP_NAME);                                 // returns at once if it had to open the portal
  String base = String("washly/devices/") + MACHINE_ID + "/";
  tCmd = base + "command"; tAck = base + "ack"; tStatus = base + "status"; tHb = base + "heartbeat"; tPresence = base + "presence";
  mqtt.setServer(mqttHost, atoi(mqttPort)); mqtt.setCallback(onCommand); mqtt.setBufferSize(512);
}

void loop() {
  wifiTick();
  mqttTick();
  uint32_t now = millis();
  if (m.state == WASHING && remaining() == 0) { enter(COMPLETED); publishStatus(); }   // timer keeps running offline
  if (m.state == WASHING && now - lastSave > 5000) saveState();
  if (m.state == WASHING && now - lastStatus > STATUS_MS) publishStatus();
  if (mqtt.connected() && now - lastHb > HEARTBEAT_MS) {
    lastHb = now; JsonDocument d; d["machine_id"] = MACHINE_ID; d["uptime"] = now / 1000; d["rssi"] = WiFi.RSSI();
    char b[96]; size_t n = serializeJson(d, b, sizeof b); mqtt.publish(tHb.c_str(), (const uint8_t*)b, n);
  }
}
