import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/placement-preparation", "/about", "/faq", "/support", "/privacy", "/terms"]
    .map(path => ({ url: "https://www.qubira.in" + path }));
}
