import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";
const config: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [{
      protocol: "https",
      hostname: process.env.BLOB_PUBLIC_HOST || "ym30t6mlw6il37ne.public.blob.vercel-storage.com",
      pathname: "/event-summaries/**",
    }],
  },
};
export default withWorkflow(config);
