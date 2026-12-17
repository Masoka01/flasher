import "./globals.css";
export const metadata = { title: "Web Flasher: ESP32-C3 & Blue Pill" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="id"><body>{children}</body></html>);
}
