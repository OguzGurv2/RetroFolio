import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	outputFileTracingRoot: process.cwd(),
	// shown on the boot screen
	env: { NEXT_PUBLIC_BUILD_ID: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7) },
	// the page fetches these early and the engine asks for them again a moment later: that has to come out of the cache
	headers: async () => [{ source: "/room/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }] }],
};

export default nextConfig;
