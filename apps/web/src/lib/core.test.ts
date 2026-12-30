import test from "node:test";
import assert from "node:assert/strict";
import { computeTankVolume, estimateMinutesToFull } from "./tank-math";
import {
  decryptField,
  encryptField,
  hashSecret,
  signDeviceCommand,
  verifySecret,
} from "./crypto";
import { automationRuleSchema, tankSchema } from "./validation";

test("computeTankVolume calculates cylindrical volume accurately", () => {
  const res = computeTankVolume(
    {
      shape: "cylindrical",
      capacityLiters: 2000,
      heightCm: 160,
      diameterCm: 126,
      emptyDistanceCm: 165,
      fullDistanceCm: 15,
    },
    90 // exact midpoint -> 50%
  );
  assert.equal(res.valid, true);
  assert.equal(res.levelPct, 50);
  assert.ok(res.volumeLiters > 990 && res.volumeLiters < 1010);
});

test("computeTankVolume rejects implausible ultrasonic distance", () => {
  const res = computeTankVolume(
    {
      shape: "rectangular",
      capacityLiters: 1000,
      heightCm: 100,
      lengthCm: 100,
      widthCm: 100,
      emptyDistanceCm: 110,
      fullDistanceCm: 10,
    },
    260
  );
  assert.equal(res.valid, false);
});

test("estimateMinutesToFull handles positive and zero fill rates", () => {
  assert.equal(estimateMinutesToFull(500, 1500, 25), 40);
  assert.equal(estimateMinutesToFull(1500, 1500, 25), null);
  assert.equal(estimateMinutesToFull(500, 1500, 0), null);
});

test("crypto helpers roundtrip encryption, scrypt hashing, and HMAC signing", () => {
  const enc = encryptField("super-secret-device-key");
  assert.notEqual(enc, "super-secret-device-key");
  assert.equal(decryptField(enc), "super-secret-device-key");

  const hashed = hashSecret("mqtt-pass-123");
  assert.equal(verifySecret("mqtt-pass-123", hashed), true);
  assert.equal(verifySecret("wrong-pass", hashed), false);

  const sig1 = signDeviceCommand("k1", "cmd_1", "pump_on", 1700000000000);
  const sig2 = signDeviceCommand("k1", "cmd_1", "pump_on", 1700000000000);
  assert.equal(sig1.length, 64);
  assert.equal(sig1, sig2);
});

test("automationRuleSchema rejects invalid start/stop thresholds", () => {
  const bad = automationRuleSchema.safeParse({
    tankId: "30000000-0000-4000-8000-000000000001",
    enabled: true,
    startBelowPct: 80,
    stopAtPct: 82,
    maxPumpRuntimeMin: 45,
    minRestTimeMin: 15,
  });
  assert.equal(bad.success, false);
});

test("tankSchema rejects emptyDistance <= fullDistance", () => {
  const bad = tankSchema.safeParse({
    propertyId: "10000000-0000-4000-8000-000000000001",
    name: "Bad Tank",
    shape: "cylindrical",
    capacityLiters: 1000,
    heightCm: 100,
    emptyDistanceCm: 15,
    fullDistanceCm: 25,
  });
  assert.equal(bad.success, false);
});
