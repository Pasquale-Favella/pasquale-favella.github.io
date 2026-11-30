import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const dynamic = "force-static";

export function GET() {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        padding: "80px",
        background: "#fbf0e4",
        color: "#101324",
        borderTop: "20px solid #223c5b",
      }}
    >
      <div style={{ color: "#b92f19", fontSize: 36 }}>{siteConfig.author.role}</div>
      <div style={{ fontSize: 100, marginTop: 14 }}>{siteConfig.author.name}</div>
      <div style={{ color: "#223c5b", fontSize: 35, marginTop: 24 }}>
        {`${siteConfig.headline.text} ${siteConfig.headline.emphasis}.`}
      </div>
    </div>,
    siteConfig.socialImage,
  );
}
