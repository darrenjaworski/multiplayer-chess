import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig({
  // Sub-path the app is served from, e.g. /multiplayer-chess/ on GitHub Pages.
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  server: {
    open: true,
    fs: {
      // The shared client/server contract lives outside the client. Allow
      // exactly that folder, not the whole repository.
      allow: [__dirname, path.resolve(__dirname, "../contract")],
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // React and the router change far less often than app code, so a
            // separate chunk stays cached across deploys.
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
