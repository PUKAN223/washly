#pragma once
// Compile-time defaults. MQTT host/port/credentials are editable on the WASHLY-SETUP page
// (WiFiManager custom params) and persisted in LittleFS, so no reflash is needed.
#define MACHINE_ID        "WM-001"
#define SETUP_AP_NAME     "WASHLY-SETUP"
#define DEFAULT_MQTT_HOST "192.168.1.100"
#define DEFAULT_MQTT_PORT "1883"
#define HEARTBEAT_MS      10000
#define STATUS_MS         5000
#define MQTT_RETRY_MIN_MS 1000
#define MQTT_RETRY_MAX_MS 30000
// Optional: wire a relay/LED here to represent the motor.
#define MOTOR_PIN         LED_BUILTIN   // active LOW on NodeMCU
