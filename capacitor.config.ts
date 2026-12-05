import type { CapacitorConfig } from "@capacitor/cli";

// Score26 als echte App (iPhone/iPad über TestFlight, Android als APK oder über Google Play).
//
// Alpha-Einstellung: Die App lädt die Live-Version von score26-six.vercel.app.
// Vorteil: Jede Änderung, die live geht, haben die Tester sofort, ohne neue App-Version.
// Login-Links aus E-Mails und die Offline-Zwischenspeicherung funktionieren wie in der Web-App.
// Vor der Veröffentlichung im Store stellen wir auf "Dateien in der App" um (server.url entfernen),
// weil Apple reine Webseiten-Hüllen ablehnt.
const config: CapacitorConfig = {
  appId: "app.score26.dart",
  appName: "Score26",
  webDir: "out",
  backgroundColor: "#060608",
  appendUserAgent: "Score26App",
  server: {
    url: "https://score26-six.vercel.app",
    cleartext: false,
  },
  ios: { contentInset: "never", limitsNavigationsToAppBoundDomains: true },
  android: { allowMixedContent: false },
};

export default config;
