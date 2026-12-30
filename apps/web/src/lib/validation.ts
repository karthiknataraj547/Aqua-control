import { z } from "zod";

export const otpRequestSchema = z.object({
  mobileNumber: z.string().regex(/^\+?[1-9]\d{7,14}$/, "Enter a valid E.164 mobile number"),
  purpose: z.enum(["login", "change_mobile", "verify_email"]).default("login"),
});

export const otpVerifySchema = z.object({
  mobileNumber: z.string().regex(/^\+?[1-9]\d{7,14}$/),
  code: z.string().regex(/^\d{6}$/, "OTP must be 6 digits"),
  fullName: z.string().trim().min(2).max(100).optional(),
  purpose: z.enum(["login", "change_mobile", "verify_email"]).default("login"),
});

export const googleAuthSchema = z.object({
  idToken: z.string().min(20),
});

export const propertyCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  address: z.string().trim().max(250).optional(),
  timezone: z.string().trim().min(2).max(60).default("Asia/Kolkata"),
});

export const tankSchema = z
  .object({
    propertyId: z.string().uuid(),
    deviceId: z.string().uuid().nullable().optional(),
    name: z.string().trim().min(2).max(100),
    shape: z.enum(["rectangular", "cylindrical", "custom"]),
    capacityLiters: z.number().positive().max(1_000_000),
    heightCm: z.number().positive().max(2000),
    diameterCm: z.number().positive().max(2000).nullable().optional(),
    lengthCm: z.number().positive().max(5000).nullable().optional(),
    widthCm: z.number().positive().max(5000).nullable().optional(),
    sensorMountOffsetCm: z.number().min(0).max(200).default(5),
    emptyDistanceCm: z.number().positive().max(2500),
    fullDistanceCm: z.number().min(0).max(2400),
  })
  .refine((v) => v.emptyDistanceCm > v.fullDistanceCm, {
    message: "Empty calibration distance must be greater than full calibration distance",
    path: ["emptyDistanceCm"],
  });

export const automationRuleSchema = z
  .object({
    tankId: z.string().uuid(),
    enabled: z.boolean(),
    startBelowPct: z.number().min(5).max(90),
    stopAtPct: z.number().min(10).max(100),
    maxPumpRuntimeMin: z.number().int().min(1).max(360),
    minRestTimeMin: z.number().int().min(0).max(180),
    lowWaterAlertPct: z.number().min(5).max(80).default(20),
    highWaterAlertPct: z.number().min(50).max(100).default(95),
    tdsMaxAlertPpm: z.number().min(50).max(3000).default(500),
    subnodeTimeoutSec: z.number().int().min(10).max(300).default(30),
    alertSubnodeOffline: z.boolean().default(true),
    alertSensorFault: z.boolean().default(true),
    alertPumpFailure: z.boolean().default(true),
    dryRunProtection: z.boolean().default(true),
  })
  .refine((v) => v.startBelowPct + 5 <= v.stopAtPct, {
    message: "Stop threshold must be at least 5% higher than start threshold",
    path: ["stopAtPct"],
  });

export const deviceCommandSchema = z.object({
  commandType: z.enum([
    "pump_on",
    "pump_off",
    "set_mode",
    "estop",
    "clear_estop",
    "sync_config",
    "ota_update",
  ]),
  payload: z.record(z.unknown()).optional(),
  ttlSeconds: z.number().int().min(10).max(300).default(60),
});

export const deviceProvisionSchema = z.object({
  hardwareId: z.string().trim().min(4).max(64),
  macAddress: z.string().regex(/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/, "Invalid MAC address"),
  popCode: z.string().min(4).max(64),
  propertyId: z.string().uuid(),
  name: z.string().trim().min(2).max(100).default("Water Tank Controller"),
});

export const decommissionSchema = z.object({
  confirmHardwareId: z.string().min(4),
  factoryReset: z.boolean().default(true),
  reason: z.string().trim().max(300).optional(),
});

export const createTicketSchema = z.object({
  deviceId: z.string().uuid().nullable().optional(),
  category: z.enum([
    "device_offline",
    "water_level_sensor",
    "tds_sensor",
    "pump_not_starting",
    "pump_not_stopping",
    "automation_issue",
    "wifi_connectivity",
    "other",
  ]),
  subject: z.string().trim().min(4).max(140),
  description: z.string().trim().min(10).max(4000),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
});

export const updateTicketSchema = z.object({
  status: z
    .enum(["new", "assigned", "in_progress", "waiting_customer", "resolved", "closed"])
    .optional(),
  assignedTo: z.string().uuid().nullable().optional(),
  resolutionNotes: z.string().trim().max(2000).optional(),
  comment: z.string().trim().min(1).max(2000).optional(),
  isInternal: z.boolean().default(false),
});
