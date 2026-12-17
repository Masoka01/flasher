export type Target = "auto" | "esp32c3" | "bluepill";

// USB vendor:product yang umum dipakai board-board ini
const HINTS: { vid: number; pid?: number; target: Exclude<Target, "auto">; label: string }[] = [
  { vid: 0x303a, pid: 0x1001, target: "esp32c3", label: "ESP32-C3 (USB Serial/JTAG bawaan)" },
  { vid: 0x303a, target: "esp32c3", label: "Espressif USB" },
  { vid: 0x10c4, pid: 0xea60, target: "esp32c3", label: "CP210x (biasanya board ESP)" },
  { vid: 0x1a86, pid: 0x7523, target: "bluepill", label: "CH340 (adapter serial, cek targetnya)" },
  { vid: 0x0403, target: "bluepill", label: "FTDI (adapter serial, cek targetnya)" },
  { vid: 0x0483, pid: 0x5740, target: "bluepill", label: "STM32 USB CDC" },
];

export function hint(vid?: number, pid?: number) {
  if (vid === undefined) return null;
  return HINTS.find((h) => h.vid === vid && (h.pid === undefined || h.pid === pid)) ?? null;
}

export const STM32_IDS: Record<number, string> = {
  0x410: "STM32F103 (medium density, Blue Pill)",
  0x412: "STM32F103 (low density)",
  0x414: "STM32F103 (high density)",
  0x420: "STM32F100", 0x413: "STM32F405/407",
};
