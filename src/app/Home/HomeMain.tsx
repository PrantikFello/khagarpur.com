"use client";

import { PlexusVisual } from "@/components/Plexus";
import dynamic from "next/dynamic";

// Disable SSR for components using React Query, Canvas, WebGL, or DOM APIs
const Hero = dynamic(() => import("@/my_components/home_comp/HeroMain"), {
  ssr: false,
});

const HomeCardsIterator = dynamic(
  () => import("@/my_components/home_comp/HomeCards"),
  {
    ssr: false,
  }
);

export default function HomeMain() {
  return (
    <div className="w-full">
      <div className="h-full w-full fixed"> <PlexusVisual /></div>

      <Hero />
      <HomeCardsIterator />
    </div>
  );
}

