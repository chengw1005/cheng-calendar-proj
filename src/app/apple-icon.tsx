import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS masks the icon with its own rounded corners and does not handle
// transparency, so the background is drawn opaque and edge to edge.
export default function AppleIcon() {
  const marked = new Set([1, 3, 4, 7, 9, 10]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #115e59 0%, #0f766e 45%, #14b8a6 100%)",
        }}
      >
        <div
          style={{
            width: 116,
            height: 112,
            display: "flex",
            flexDirection: "column",
            borderRadius: 18,
            background: "#ffffff",
            overflow: "hidden",
          }}
        >
          <div style={{ height: 22, background: "#0b4f4a", display: "flex" }} />
          <div
            style={{
              flex: 1,
              display: "flex",
              flexWrap: "wrap",
              alignContent: "center",
              justifyContent: "center",
              gap: 8,
              padding: "10px 12px",
            }}
          >
            {Array.from({ length: 12 }, (_, i) => (
              <div
                key={i}
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 5,
                  background: marked.has(i) ? "#14b8a6" : "#d7e3e1",
                }}
              />
            ))}
          </div>
        </div>
      </div>
    ),
    size
  );
}
