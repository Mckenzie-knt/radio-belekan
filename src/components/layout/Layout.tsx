import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import AudioPlayer from "./AudioPlayer";
import SponsorBanner from "@/components/sponsors/SponsorBanner";
import SponsorFooter from "@/components/sponsors/SponsorFooter";

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Marge de securite sous la barre de statut Android (edge-to-edge, API 35) */}
      <div aria-hidden className="h-[env(safe-area-inset-top)] bg-background shrink-0" />
      <SponsorBanner />
      <Navbar />
      <main className="flex-1 pb-28">
        <Outlet />
      </main>
      <SponsorFooter />
      <AudioPlayer />
    </div>
  );
}
