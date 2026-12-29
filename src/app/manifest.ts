import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calendar Check-in",
    short_name: "Calendar",
    description: "Daily activity check-ins, calendar records and stats",
    start_url: "/calendar",
    display: "standalone",
    background_color: "#f7f9fc",
    theme_color: "#0f766e",
    icons: [
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
