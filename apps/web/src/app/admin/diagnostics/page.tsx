import { AdminModuleView } from "@/components/admin/AdminModuleView";

export default function AdminDiagnosticsPage() {
  return (
    <AdminModuleView
      title="Diagnostics"
      subtitle="Run connectivity probes, A02YYUW ultrasonic checks, TDS probe validation, and ESP-NOW packet health audits."
      metrics={[
        { label: "Ultrasonic Sensor", value: "A02YYUW", hint: "9600 baud UART + median" },
        { label: "TDS Interface", value: "ADC1_CH6", hint: "Temp-compensated ppm" },
        { label: "Bench Test Guide", value: "READY", hint: "docs/HARDWARE_BENCH_TEST.md" },
        { label: "Smoke Tests", value: "10 / 10", hint: "All API checks green" },
      ]}
      tableTitle="Diagnostic Checks"
      items={[
        { name: "A02YYUW Frame Checksum Test", detail: "Validates [0xFF][H][L][SUM] frames & 3 cm blind zone", meta: "firmware/sub_node/src/a02yyuw_sensor.cpp", status: "ok", badge: "VERIFIED" },
        { name: "TDS Open-Circuit / Rail Check", detail: "Detects unplugged probe or ADC > 4085 rail fault", meta: "firmware/sub_node/src/tds_sensor.cpp", status: "ok", badge: "VERIFIED" },
        { name: "Local E-STOP Reboot Latch Test", detail: "Confirms NVS keeps pump OFF across power cycle", meta: "firmware/main_node/src/safety_controller.cpp", status: "ok", badge: "READY" },
        { name: "EMQX Auth / ACL Security Check", detail: "Denies missing webhook secret & cross-device topics", meta: "npm run test:smoke (403 verified)", status: "ok", badge: "PASS" },
      ]}
    />
  );
}
