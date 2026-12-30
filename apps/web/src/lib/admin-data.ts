import { query } from "./db";

export interface AdminOverviewStats {
  totalUsers: number;
  activeUsers: number;
  totalTanks: number;
  connectedDevices: number;
  offlineDevices: number;
  mainDisconnections: number;
  subDisconnections: number;
  activePumps: number;
  totalWaterMonitoredL: number;
  openTickets: number;
  firmwareDistribution: Array<{ version: string; count: number; pct: number }>;
  usingPreviewData: boolean;
}

export interface AdminDeviceRow {
  id: string;
  hardwareId: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  tankName: string;
  propertyName: string;
  macAddress: string;
  subnodeMac: string;
  mainOnline: boolean;
  subOnline: boolean;
  mqttConnected: boolean;
  firmwareVersion: string;
  subFirmwareVersion: string;
  wifiRssiDbm: number;
  espnowRssiDbm: number;
  levelPct: number;
  volumeL: number;
  capacityL: number;
  tdsPpm: number;
  pumpState: "running" | "stopped" | "fault" | "estop_latched";
  pumpMode: "auto" | "manual";
  health: "normal" | "warning" | "critical" | "offline" | "decommissioned";
  lastSeenLabel: string;
  uptimeHours: number;
}

export const PREVIEW_DEVICES: AdminDeviceRow[] = [
  {
    id: "20000000-0000-4000-8000-000000000001",
    hardwareId: "AQC-MAIN-0001",
    name: "Rooftop Controller A",
    ownerName: "Arjun Nair",
    ownerEmail: "arjun.nair@example.com",
    tankName: "Overhead Tank A",
    propertyName: "Lakeview Residence",
    macAddress: "AA:BB:CC:DD:EE:01",
    subnodeMac: "AA:BB:CC:DD:EE:11",
    mainOnline: true,
    subOnline: true,
    mqttConnected: true,
    firmwareVersion: "2.4.1",
    subFirmwareVersion: "1.9.2",
    wifiRssiDbm: -54,
    espnowRssiDbm: -49,
    levelPct: 72.5,
    volumeL: 1450,
    capacityL: 2000,
    tdsPpm: 218,
    pumpState: "running",
    pumpMode: "auto",
    health: "normal",
    lastSeenLabel: "4s ago",
    uptimeHours: 134,
  },
  {
    id: "20000000-0000-4000-8000-000000000002",
    hardwareId: "AQC-MAIN-0002",
    name: "Terrace North Unit",
    ownerName: "Meera Krishnan",
    ownerEmail: "meera.k@example.com",
    tankName: "North Overhead 5KL",
    propertyName: "Palm Heights Villa",
    macAddress: "AA:BB:CC:DD:EE:02",
    subnodeMac: "AA:BB:CC:DD:EE:12",
    mainOnline: true,
    subOnline: false,
    mqttConnected: true,
    firmwareVersion: "2.4.1",
    subFirmwareVersion: "1.9.0",
    wifiRssiDbm: -63,
    espnowRssiDbm: -89,
    levelPct: 48.0,
    volumeL: 2400,
    capacityL: 5000,
    tdsPpm: 304,
    pumpState: "fault",
    pumpMode: "auto",
    health: "warning",
    lastSeenLabel: "11s ago",
    uptimeHours: 89,
  },
  {
    id: "20000000-0000-4000-8000-000000000003",
    hardwareId: "AQC-MAIN-0003",
    name: "Sump Controller East",
    ownerName: "Rahul Menon",
    ownerEmail: "rahul.m@example.com",
    tankName: "East Wing Tank",
    propertyName: "Greenridge Apartments",
    macAddress: "AA:BB:CC:DD:EE:03",
    subnodeMac: "AA:BB:CC:DD:EE:13",
    mainOnline: true,
    subOnline: true,
    mqttConnected: true,
    firmwareVersion: "2.3.8",
    subFirmwareVersion: "1.9.2",
    wifiRssiDbm: -59,
    espnowRssiDbm: -53,
    levelPct: 24.0,
    volumeL: 720,
    capacityL: 3000,
    tdsPpm: 462,
    pumpState: "running",
    pumpMode: "auto",
    health: "normal",
    lastSeenLabel: "2s ago",
    uptimeHours: 412,
  },
  {
    id: "20000000-0000-4000-8000-000000000004",
    hardwareId: "AQC-MAIN-0004",
    name: "Courtyard Tower",
    ownerName: "Priya Shetty",
    ownerEmail: "priya.s@example.com",
    tankName: "Main Overhead 1.5KL",
    propertyName: "Breeze Cottage",
    macAddress: "AA:BB:CC:DD:EE:04",
    subnodeMac: "AA:BB:CC:DD:EE:14",
    mainOnline: false,
    subOnline: false,
    mqttConnected: false,
    firmwareVersion: "2.3.8",
    subFirmwareVersion: "1.8.4",
    wifiRssiDbm: -88,
    espnowRssiDbm: 0,
    levelPct: 61.2,
    volumeL: 918,
    capacityL: 1500,
    tdsPpm: 195,
    pumpState: "estop_latched",
    pumpMode: "manual",
    health: "critical",
    lastSeenLabel: "28m ago",
    uptimeHours: 0,
  },
];

export const PREVIEW_OVERVIEW: AdminOverviewStats = {
  totalUsers: 1284,
  activeUsers: 962,
  totalTanks: 1742,
  connectedDevices: 1618,
  offlineDevices: 124,
  mainDisconnections: 38,
  subDisconnections: 86,
  activePumps: 147,
  totalWaterMonitoredL: 3_420_800,
  openTickets: 29,
  firmwareDistribution: [
    { version: "v2.4.1", count: 1094, pct: 63 },
    { version: "v2.3.8", count: 486, pct: 28 },
    { version: "v2.2.x", count: 162, pct: 9 },
  ],
  usingPreviewData: true,
};

export async function getAdminOverview(): Promise<AdminOverviewStats> {
  try {
    const [u, t, d, tk, fw] = await Promise.all([
      query<{ total: string; active: string }>(
        `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE last_active_at > NOW() - INTERVAL '7 days') AS active FROM users WHERE status <> 'deleted'`
      ),
      query<{ total: string; water_l: string }>(
        `SELECT COUNT(*) AS total, COALESCE(SUM(capacity_liters), 0) AS water_l FROM tanks`
      ),
      query<{
        online: string;
        offline: string;
        main_disc: string;
        sub_disc: string;
        active_pumps: string;
      }>(
        `SELECT
           COUNT(*) FILTER (WHERE h.main_online) AS online,
           COUNT(*) FILTER (WHERE NOT COALESCE(h.main_online, false)) AS offline,
           COUNT(*) FILTER (WHERE NOT COALESCE(h.main_online, false)) AS main_disc,
           COUNT(*) FILTER (WHERE COALESCE(h.main_online, false) AND NOT COALESCE(h.sub_online, false)) AS sub_disc,
           COUNT(*) FILTER (WHERE h.pump_state = 'running') AS active_pumps
         FROM devices d
         LEFT JOIN device_health h ON h.device_id = d.id
         WHERE NOT d.is_decommissioned`
      ),
      query<{ open: string }>(
        `SELECT COUNT(*) AS open FROM support_tickets WHERE status IN ('new','assigned','in_progress','waiting_customer')`
      ),
      query<{ version: string; cnt: string }>(
        `SELECT main_firmware_version AS version, COUNT(*) AS cnt FROM devices WHERE NOT is_decommissioned GROUP BY main_firmware_version ORDER BY cnt DESC LIMIT 5`
      ),
    ]);

    const totalDevices = Number(d.rows[0]?.online ?? 0) + Number(d.rows[0]?.offline ?? 0);
    return {
      totalUsers: Number(u.rows[0]?.total ?? 0),
      activeUsers: Number(u.rows[0]?.active ?? 0),
      totalTanks: Number(t.rows[0]?.total ?? 0),
      connectedDevices: Number(d.rows[0]?.online ?? 0),
      offlineDevices: Number(d.rows[0]?.offline ?? 0),
      mainDisconnections: Number(d.rows[0]?.main_disc ?? 0),
      subDisconnections: Number(d.rows[0]?.sub_disc ?? 0),
      activePumps: Number(d.rows[0]?.active_pumps ?? 0),
      totalWaterMonitoredL: Number(t.rows[0]?.water_l ?? 0),
      openTickets: Number(tk.rows[0]?.open ?? 0),
      firmwareDistribution: fw.rows.map((r) => ({
        version: `v${r.version}`,
        count: Number(r.cnt),
        pct: totalDevices > 0 ? Math.round((Number(r.cnt) / totalDevices) * 100) : 0,
      })),
      usingPreviewData: false,
    };
  } catch {
    return PREVIEW_OVERVIEW;
  }
}

export async function getAdminDevices(): Promise<AdminDeviceRow[]> {
  try {
    const res = await query<{
      id: string;
      hardware_id: string;
      name: string;
      owner_name: string | null;
      owner_email: string | null;
      tank_name: string | null;
      property_name: string | null;
      mac_address: string;
      subnode_mac: string | null;
      main_online: boolean | null;
      sub_online: boolean | null;
      mqtt_connected: boolean | null;
      main_firmware_version: string;
      sub_firmware_version: string | null;
      wifi_rssi_dbm: number | null;
      espnow_rssi_dbm: number | null;
      water_level_pct: string | null;
      water_volume_l: string | null;
      capacity_liters: string | null;
      tds_ppm: string | null;
      pump_state: AdminDeviceRow["pumpState"] | null;
      pump_mode: AdminDeviceRow["pumpMode"] | null;
      health_status: AdminDeviceRow["health"];
      uptime_sec: string | null;
      last_heartbeat_at: string | null;
    }>(
      `SELECT d.id, d.hardware_id, d.name, u.full_name AS owner_name, u.email AS owner_email,
              t.name AS tank_name, p.name AS property_name, d.mac_address, d.subnode_mac,
              h.main_online, h.sub_online, h.mqtt_connected, d.main_firmware_version,
              d.sub_firmware_version, h.wifi_rssi_dbm, h.espnow_rssi_dbm, h.water_level_pct,
              h.water_volume_l, t.capacity_liters, h.tds_ppm, h.pump_state, h.pump_mode,
              d.health_status, h.uptime_sec, h.last_heartbeat_at
       FROM devices d
       LEFT JOIN users u ON u.id = d.owner_id
       LEFT JOIN properties p ON p.id = d.property_id
       LEFT JOIN tanks t ON t.device_id = d.id
       LEFT JOIN device_health h ON h.device_id = d.id
       ORDER BY d.updated_at DESC
       LIMIT 200`
    );
    if (res.rows.length === 0) return PREVIEW_DEVICES;
    return res.rows.map((r) => ({
      id: r.id,
      hardwareId: r.hardware_id,
      name: r.name,
      ownerName: r.owner_name ?? "Unassigned",
      ownerEmail: r.owner_email ?? "—",
      tankName: r.tank_name ?? "Unlinked",
      propertyName: r.property_name ?? "—",
      macAddress: r.mac_address,
      subnodeMac: r.subnode_mac ?? "Unpaired",
      mainOnline: Boolean(r.main_online),
      subOnline: Boolean(r.sub_online),
      mqttConnected: Boolean(r.mqtt_connected),
      firmwareVersion: r.main_firmware_version,
      subFirmwareVersion: r.sub_firmware_version ?? "—",
      wifiRssiDbm: r.wifi_rssi_dbm ?? 0,
      espnowRssiDbm: r.espnow_rssi_dbm ?? 0,
      levelPct: Number(r.water_level_pct ?? 0),
      volumeL: Number(r.water_volume_l ?? 0),
      capacityL: Number(r.capacity_liters ?? 0),
      tdsPpm: Number(r.tds_ppm ?? 0),
      pumpState: r.pump_state ?? "stopped",
      pumpMode: r.pump_mode ?? "auto",
      health: r.health_status,
      lastSeenLabel: r.last_heartbeat_at
        ? `${Math.max(1, Math.round((Date.now() - new Date(r.last_heartbeat_at).getTime()) / 1000))}s ago`
        : "Never",
      uptimeHours: Math.round(Number(r.uptime_sec ?? 0) / 3600),
    }));
  } catch {
    return PREVIEW_DEVICES;
  }
}

export { PREVIEW_HOURLY_LEVEL } from "./preview-data";

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  registered: string;
  tankCount: number;
  deviceCount: number;
  openTickets: number;
  lastActive: string;
  status: "active" | "suspended" | "deleted";
}

export async function getAdminUsers(): Promise<AdminUserRow[]> {
  try {
    const res = await query<{
      id: string;
      full_name: string;
      email: string | null;
      mobile_number: string | null;
      created_at: string;
      tank_count: number;
      device_count: number;
      open_tickets: number;
      last_active_at: string | null;
      status: AdminUserRow["status"];
    }>(
      `SELECT u.id, u.full_name, u.email, u.mobile_number, u.created_at, u.last_active_at, u.status,
              (SELECT COUNT(*)::int FROM tanks t WHERE t.owner_id = u.id) AS tank_count,
              (SELECT COUNT(*)::int FROM devices d WHERE d.owner_id = u.id) AS device_count,
              (SELECT COUNT(*)::int FROM support_tickets st WHERE st.owner_id = u.id AND st.status <> 'closed') AS open_tickets
       FROM users u
       WHERE u.status <> 'deleted'
       ORDER BY u.created_at DESC
       LIMIT 100`
    );
    if (res.rows.length > 0) {
      return res.rows.map((r) => ({
        id: r.id,
        fullName: r.full_name,
        email: r.email ?? "—",
        mobileNumber: r.mobile_number ?? "—",
        registered: new Date(r.created_at).toISOString().slice(0, 10),
        tankCount: r.tank_count,
        deviceCount: r.device_count,
        openTickets: r.open_tickets,
        lastActive: r.last_active_at ? new Date(r.last_active_at).toISOString().slice(0, 16).replace("T", " ") : "Never",
        status: r.status,
      }));
    }
  } catch {
    // Fallback below
  }
  return [
    { id: "u1", fullName: "Arjun Nair", email: "arjun.nair@example.com", mobileNumber: "+91 98765 43210", registered: "2026-08-14", tankCount: 2, deviceCount: 2, openTickets: 0, lastActive: "12m ago", status: "active" },
    { id: "u2", fullName: "Meera Krishnan", email: "meera.k@example.com", mobileNumber: "+91 98450 11223", registered: "2026-09-03", tankCount: 1, deviceCount: 1, openTickets: 1, lastActive: "1h ago", status: "active" },
    { id: "u3", fullName: "Rahul Menon", email: "rahul.m@example.com", mobileNumber: "+91 94471 88990", registered: "2026-07-22", tankCount: 3, deviceCount: 3, openTickets: 0, lastActive: "4m ago", status: "active" },
    { id: "u4", fullName: "Priya Shetty", email: "priya.s@example.com", mobileNumber: "+91 99012 33445", registered: "2026-10-19", tankCount: 1, deviceCount: 1, openTickets: 2, lastActive: "3d ago", status: "suspended" },
  ];
}

export interface AdminTicketRow {
  ticketNumber: string;
  customer: string;
  hardwareId: string;
  category: string;
  subject: string;
  priority: string;
  status: string;
}

export async function getAdminTickets(): Promise<AdminTicketRow[]> {
  try {
    const res = await query<{
      ticket_number: string;
      owner_name: string | null;
      hardware_id: string | null;
      category: string;
      subject: string;
      priority: string;
      status: string;
    }>(
      `SELECT st.ticket_number, u.full_name AS owner_name, d.hardware_id,
              st.category, st.subject, st.priority, st.status
       FROM support_tickets st
       LEFT JOIN users u ON u.id = st.owner_id
       LEFT JOIN devices d ON d.id = st.device_id
       ORDER BY st.created_at DESC
       LIMIT 100`
    );
    if (res.rows.length > 0) {
      return res.rows.map((r) => ({
        ticketNumber: r.ticket_number,
        customer: r.owner_name ?? "Customer",
        hardwareId: r.hardware_id ?? "—",
        category: r.category.replace(/_/g, " "),
        subject: r.subject,
        priority: r.priority,
        status: r.status,
      }));
    }
  } catch {
    // Fallback below
  }
  return [
    { ticketNumber: "AQC-TKT-2026-4812", customer: "Meera Krishnan", hardwareId: "AQC-MAIN-0002", category: "water level sensor", subject: "Subnode intermittent ESP-NOW dropouts on terrace", priority: "high", status: "in_progress" },
    { ticketNumber: "AQC-TKT-2026-4809", customer: "Priya Shetty", hardwareId: "AQC-MAIN-0004", category: "pump not starting", subject: "E-STOP remained latched after power outage", priority: "critical", status: "assigned" },
    { ticketNumber: "AQC-TKT-2026-4795", customer: "Arjun Nair", hardwareId: "AQC-MAIN-0001", category: "tds sensor", subject: "TDS calibration variance after tank cleaning", priority: "normal", status: "resolved" },
    { ticketNumber: "AQC-TKT-2026-4781", customer: "Rahul Menon", hardwareId: "AQC-MAIN-0003", category: "wifi connectivity", subject: "Signal drops below -80 dBm in basement sump", priority: "low", status: "waiting_customer" },
  ];
}

export interface AdminFirmwareRow {
  nodeType: string;
  version: string;
  releaseChannel: string;
  sha256Short: string;
  changelog: string;
  isMandatory: boolean;
}

export async function getAdminFirmware(): Promise<AdminFirmwareRow[]> {
  try {
    const res = await query<{
      node_type: string;
      version: string;
      release_channel: string;
      sha256_checksum: string;
      changelog: string | null;
      is_mandatory: boolean;
    }>(`SELECT node_type, version, release_channel, sha256_checksum, changelog, is_mandatory FROM firmware_versions ORDER BY created_at DESC LIMIT 50`);
    if (res.rows.length > 0) {
      return res.rows.map((r) => ({
        nodeType: r.node_type,
        version: r.version,
        releaseChannel: r.release_channel,
        sha256Short: `${r.sha256_checksum.slice(0, 6)}…${r.sha256_checksum.slice(-6)}`,
        changelog: r.changelog ?? "—",
        isMandatory: r.is_mandatory,
      }));
    }
  } catch {
    // Fallback below
  }
  return [
    { nodeType: "main", version: "2.4.1", releaseChannel: "stable", sha256Short: "a89f12…3c04de", changelog: "Hardened E-STOP latch across brownout reset & tighter replay window.", isMandatory: false },
    { nodeType: "main", version: "2.3.8", releaseChannel: "stable", sha256Short: "b214ab…99f180", changelog: "Baseline production firmware.", isMandatory: false },
    { nodeType: "sub", version: "1.9.2", releaseChannel: "stable", sha256Short: "c77a01…d812fe", changelog: "Improved A02YYUW median filter and TDS temperature compensation.", isMandatory: false },
  ];
}

export interface AdminAuditRow {
  ts: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  detail: string;
}

export interface AdminUserProfileRow extends AdminUserRow {
  role: "user" | "support" | "admin";
  overallHealth: "normal" | "warning" | "critical" | "offline";
  devices: AdminDeviceRow[];
  telemetryTrend: Array<{ label: string; level: number; tds: number }>;
}

export async function getAdminUserProfiles(): Promise<AdminUserProfileRow[]> {
  const [users, devices] = await Promise.all([getAdminUsers(), getAdminDevices()]);

  return users.map((u, idx) => {
    const owned = devices.filter(
      (d) =>
        d.ownerEmail.toLowerCase() === u.email.toLowerCase() ||
        d.ownerName.toLowerCase() === u.fullName.toLowerCase()
    );

    let overallHealth: AdminUserProfileRow["overallHealth"] = "normal";
    if (owned.length === 0) {
      overallHealth = "offline";
    } else if (owned.some((d) => d.health === "critical")) {
      overallHealth = "critical";
    } else if (owned.some((d) => d.health === "warning")) {
      overallHealth = "warning";
    } else if (owned.every((d) => !d.mainOnline)) {
      overallHealth = "offline";
    }

    const base = owned[0]?.levelPct ?? 60;
    const baseTds = owned[0]?.tdsPpm ?? 220;
    const telemetryTrend = [
      { label: "00h", level: Math.max(5, Math.min(100, Math.round(base - 8 + idx * 2))), tds: Math.round(baseTds - 8) },
      { label: "04h", level: Math.max(5, Math.min(100, Math.round(base - 14))), tds: Math.round(baseTds - 3) },
      { label: "08h", level: Math.max(5, Math.min(100, Math.round(base - 22 + idx * 3))), tds: Math.round(baseTds + 9) },
      { label: "12h", level: Math.max(5, Math.min(100, Math.round(base + 11))), tds: Math.round(baseTds + 2) },
      { label: "16h", level: Math.max(5, Math.min(100, Math.round(base + 4))), tds: Math.round(baseTds - 1) },
      { label: "20h", level: Math.max(5, Math.min(100, Math.round(base))), tds: Math.round(baseTds) },
    ];

    return {
      ...u,
      role: u.email.includes("admin") ? "admin" : "user",
      overallHealth,
      devices: owned,
      telemetryTrend,
    };
  });
}

export async function getAdminAuditLogs(): Promise<AdminAuditRow[]> {
  try {
    const res = await query<{
      created_at: string;
      actor_name: string | null;
      actor_role: string | null;
      action: string;
      resource_type: string;
      resource_id: string | null;
      details: Record<string, unknown>;
    }>(
      `SELECT a.created_at, u.full_name AS actor_name, a.actor_role, a.action,
              a.resource_type, a.resource_id, a.details
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.created_at DESC
       LIMIT 100`
    );
    if (res.rows.length > 0) {
      return res.rows.map((r) => ({
        ts: new Date(r.created_at).toISOString().slice(0, 19).replace("T", " "),
        actor: r.actor_name ?? "System",
        role: r.actor_role ?? "system",
        action: r.action,
        target: r.resource_id ?? r.resource_type,
        detail: JSON.stringify(r.details ?? {}),
      }));
    }
  } catch {
    // Fallback below
  }
  return [
    { ts: "2026-12-30 13:02:14", actor: "AquaControl Admin", role: "admin", action: "device.command.estop", target: "AQC-MAIN-0004", detail: "Latched remote E-STOP" },
    { ts: "2026-12-30 12:48:02", actor: "Arjun Nair", role: "user", action: "automation.updated", target: "Overhead Tank A", detail: "start=25% stop=90%" },
    { ts: "2026-12-30 12:15:44", actor: "Meera Krishnan", role: "user", action: "auth.otp_login", target: "meera.k@example.com", detail: "Verified mobile OTP" },
    { ts: "2026-12-30 11:51:10", actor: "AquaControl Admin", role: "admin", action: "device.decommissioned", target: "AQC-MAIN-0098", detail: "Credentials revoked, reset queued" },
  ];
}
