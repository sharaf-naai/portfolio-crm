import type { NextConfig } from "next";

// Keep the shared project instructions under human control.
export default {
  agentRules: false,
  experimental: { agentUpgrade: false },
} satisfies NextConfig;
