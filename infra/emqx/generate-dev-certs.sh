#!/usr/bin/env bash
set -euo pipefail
# Generates a self-signed CA + server cert for local EMQX MQTT-over-TLS (port 8883).
# Replace with Let's Encrypt / managed PKI certificates in production!

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/certs" && pwd)"
mkdir -p "$DIR"
cd "$DIR"

CN="${1:-mqtt.aquacontrol.local}"

MSYS_NO_PATHCONV=1 openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
  -keyout "ca.key" \
  -out "cacert.pem" \
  -subj "/CN=AquaControl Dev Root CA"

MSYS_NO_PATHCONV=1 openssl req -nodes -newkey rsa:2048 \
  -keyout "key.pem" \
  -out "server.csr" \
  -subj "/CN=$CN"

openssl x509 -req -days 365 \
  -in "server.csr" \
  -CA "cacert.pem" \
  -CAkey "ca.key" \
  -CAcreateserial \
  -out "cert.pem"

rm -f "server.csr" "cacert.srl"
echo "Generated dev TLS certs under $DIR for CN=$CN"
echo "Copy cacert.pem into firmware/main_node/src/ca_cert.h to test cert pinning."
