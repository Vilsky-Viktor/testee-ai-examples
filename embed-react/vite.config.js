import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The interview only loads in a frame on an allowed site, so the dev server must keep the exact origin you added in
// the dashboard (Integrations -> Embed): http://localhost:5173. strictPort stops Vite from moving to another port.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
