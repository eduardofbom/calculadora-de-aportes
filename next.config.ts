import type { NextConfig } from "next";

const config: NextConfig = {
  experimental: {
    // The Next CLI bridge cannot parse --showConfig with the installed TypeScript 6.
    useTypeScriptCli: false,
  },
};

export default config;
