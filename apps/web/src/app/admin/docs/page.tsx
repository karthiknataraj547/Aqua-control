import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminDocsPage() {
  return (
    <AdminModuleView
      title="Documentation & Guides"
      subtitle="Architecture docs, OpenAPI 3.1 contract, hardware safety bench-test checklist, and Postman v3 suite."
      metrics={[
        { label: "OpenAPI Spec", value: "v3.1.0", hint: "docs/openapi.yaml" },
        { label: "Postman Suite", value: "7 reqs", hint: "0 lint warnings" },
        { label: "Unit Tests", value: "6 / 6", hint: "npm test" },
        { label: "Smoke Tests", value: "10 / 10", hint: "npm run test:smoke" },
      ]}
      tableTitle="Repository Documentation"
      items={[
        { name: "Platform Architecture & Quickstart", detail: "Monorepo map, locked decisions, Docker Compose & dev setup", meta: "README.md", status: "ok", badge: "AVAILABLE" },
        { name: "Hardware Bench-Test & Safety Guide", detail: "Contactor wiring, E-STOP latch, A02YYUW & TDS calibration", meta: "docs/HARDWARE_BENCH_TEST.md", status: "ok", badge: "AVAILABLE" },
        { name: "REST API Contract (OpenAPI 3.1)", detail: "Complete schema for all 29 Next.js API endpoints", meta: "docs/openapi.yaml", status: "ok", badge: "AVAILABLE" },
        { name: "ESP32 Two-Node Firmware Guide", detail: "Pinout, ESP-NOW MAC pairing, PlatformIO build commands", meta: "firmware/README.md", status: "ok", badge: "AVAILABLE" },
      ]}
    />
  );
}
