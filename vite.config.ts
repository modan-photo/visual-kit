import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const isMicro = mode === "micro";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
        "@tools": fileURLToPath(new URL("./src/tools", import.meta.url)),
      },
    },
    ...(isMicro
      ? {
          define: {
            "process.env.NODE_ENV": JSON.stringify("production"),
          },
          build: {
            outDir: "dist/micro",
            emptyOutDir: true,
            copyPublicDir: false,
            lib: {
              entry: fileURLToPath(
                new URL("./src/entry-micro.tsx", import.meta.url),
              ),
              formats: ["es"],
              fileName: () => "visual-kit.js",
            },
          },
        }
      : {
          base: "./",
          build: {
            outDir: "dist/standalone",
            emptyOutDir: true,
          },
        }),
  };
});
