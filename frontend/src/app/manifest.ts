import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Qubira — Learn. Build. Compete.",
    short_name: "Qubira",
    description: "AI-powered technical learning, code execution, interview prep, and live developer arena.",
    start_url: "/",
    display: "standalone",
    background_color: "#090B10",
    theme_color: "#8B7CFF",
    icons: [
      {
        src: "/brand/app-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/brand/app-icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/brand/app-icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
