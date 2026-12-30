#pragma once

// =============================================================================
// Production TLS Root CA Certificate for EMQX MQTT Broker (port 8883)
// Replace with your real CA PEM (e.g., Let's Encrypt ISRG Root X1 or private CA)
// before deploying to production hardware.
// When empty, development builds fall back to TLS without cert pinning.
// =============================================================================

static constexpr const char* AQUACONTROL_MQTT_CA_CERT_PEM = R"EOF(
)EOF";
