import path from "node:path";
import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

const cfPrismaPath = path.resolve(import.meta.dirname, "src/lib/prisma.cloudflare.ts");
const localPrismaPath = path.resolve(import.meta.dirname, "src/lib/prisma.ts");

export default defineConfig({
  resolve: {
    alias: [
      { find: "@/lib/prisma", replacement: cfPrismaPath },
      { find: localPrismaPath, replacement: cfPrismaPath },
    ],
  },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
