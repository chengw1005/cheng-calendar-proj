import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

// Browser tab favicon: the same mark as the home screen icon, simplified so
// it stays readable at 32px.
export default function Icon() {
  const marked = new Set([0, 3]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f766e",
        }}
      >
        <div
          style={{
            width: 22,
            height: 22,
            display: "flex",
            flexWrap: "wrap",
            alignContent: "center",
            justifyContent: "center",
            gap: 2,
            borderRadius: 5,
            background: "#ffffff",
            padding: 3,
          }}
        >
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              style={{
                width: 7,
                height: 7,
                borderRadius: 2,
                background: marked.has(i) ? "#14b8a6" : "#d7e3e1",
              }}
            />
          ))}
        </div>
      </div>
    ),
    size
  );
}
