import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "وتيرة — Wateera",
    short_name: "Wateera",
    description: "Calm, flexible routines that fit your life.",
    start_url: "/app",
    display: "standalone",
    background_color: "#0a0a0b",
    theme_color: "#2e573a",
    orientation: "portrait",
    icons: [
      { src: "/icons/wateera-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/wateera-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/wateera-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
