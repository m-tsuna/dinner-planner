import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "あしたの夕飯",
    short_name: "あしたの夕飯",
    start_url: "/",
    display: "standalone",
    background_color: "#fdf6ec",
    theme_color: "#de8465",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
