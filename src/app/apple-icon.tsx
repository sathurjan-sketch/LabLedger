import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#16263B",
          borderRadius: 38,
          border: "4px solid #243B59",
        }}
      >
        <svg
          width="116"
          height="116"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.75L20 7.35L12 12L4 7.35L12 2.75Z"
            fill="#356AE6"
            fillOpacity={0.38}
          />
          <path
            d="M12 2.75L20 7.35V16.65L12 21.25L4 16.65V7.35L12 2.75Z"
            stroke="#FFFFFF"
            strokeWidth={1.85}
            strokeLinejoin="round"
          />
          <path
            d="M4.2 7.5L12 12L19.8 7.5"
            stroke="#FFFFFF"
            strokeWidth={1.85}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12 12V21.1"
            stroke="#FFFFFF"
            strokeWidth={1.85}
            strokeLinecap="round"
          />
          <circle
            cx={12}
            cy={12}
            r={1.55}
            fill="#356AE6"
            stroke="#FFFFFF"
            strokeWidth={0.85}
          />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
