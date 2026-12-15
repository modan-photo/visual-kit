import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const isMicro = mode === "micro";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 3000,       // 指定启动端口
      strictPort: true, // 可选：如果端口被占用直接退出，而不是自动尝试下一个可用端口
    },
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
