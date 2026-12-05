// Schlichte Linien-Icons (selbst gezeichnet, keine fremden Lizenzen).
import type { ReactNode } from "react";

type P = { className?: string };

function Svg({ className = "h-6 w-6", children }: P & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

export const IconHome = (p: P) => <Svg {...p}><path d="M3.5 10.5 12 3.5l8.5 7" /><path d="M5.5 9v11h13V9" /><path d="M10 20v-5.5h4V20" /></Svg>;
export const IconTarget = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5.2" /><circle cx="12" cy="12" r="1.6" fill="currentColor" /></Svg>;
export const IconTrophy = (p: P) => <Svg {...p}><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M16 5.5h3a3 3 0 0 1-3 4M8 5.5H5a3 3 0 0 0 3 4" /><path d="M12 13v4M8.5 20h7M9.5 17h5v3h-5z" /></Svg>;
export const IconBolt = (p: P) => <Svg {...p}><path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12l1-8Z" /></Svg>;
export const IconUsers = (p: P) => <Svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.2A6.5 6.5 0 0 1 21.5 20" /></Svg>;
export const IconBook = (p: P) => <Svg {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" /><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5" /><path d="M9 8h7M9 11.5h5" /></Svg>;
export const IconCalendar = (p: P) => <Svg {...p}><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Svg>;
export const IconPlay = (p: P) => <Svg {...p}><path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" /></Svg>;
export const IconArrow = (p: P) => <Svg {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>;
export const IconCheck = (p: P) => <Svg {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></Svg>;
export const IconFlame = (p: P) => <Svg {...p}><path d="M12 21.5c4 0 7-2.8 7-6.8 0-4.2-3.2-6.4-4.2-10.2-2.3 1.6-3.3 3.8-3.3 5.8-1.2-.6-2-1.9-2.2-3.3C7.3 8.6 5 11.3 5 14.7c0 4 3 6.8 7 6.8Z" /></Svg>;
export const IconLive = (p: P) => <Svg {...p}><circle cx="12" cy="12" r="2.2" fill="currentColor" /><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14" /></Svg>;
export const IconTrash = (p: P) => <Svg {...p}><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></Svg>;
export const IconUser = (p: P) => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20.5a8 8 0 0 1 16 0" /></Svg>;
export const IconChat = (p: P) => <Svg {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5v-9Z" /><path d="M8.5 8.5h7M8.5 11.5h4.5" /></Svg>;
export const IconDownload = (p: P) => <Svg {...p}><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M12 7v7M9 11l3 3 3-3M10.5 18.5h3" /></Svg>;
