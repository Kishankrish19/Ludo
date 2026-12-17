import "@fontsource-variable/nunito/index.css";
import "@fontsource/fredoka/latin-600.css";
import "@fontsource/fredoka/latin-700.css";
import "./styles.css";
import "./island.css";
import "./arena.css";
export const metadata = {
  title: "Ludo Skies • Play Ludo",
  description: "Roll the dice with friends, online opponents or the computer.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/logo.svg", apple: "/icon192.png" },
};
export const viewport = {
  themeColor: "#100e29",
  width: "device-width",
  initialScale: 1,
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
