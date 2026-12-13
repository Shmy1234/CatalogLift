import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CatalogLift",
    short_name: "CatalogLift",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f4",
    theme_color: "#366348",
    icons: [192, 512].map((n) => ({
      src: "/brand/" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
    })),
  };
}
