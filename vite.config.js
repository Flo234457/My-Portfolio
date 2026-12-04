import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite' ;
import { fileURLToPath, URL } from 'node:url';


// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL(".", import.meta.url));
  const env = loadEnv(mode, root, "VITE_");
  if (Object.keys(env).some(key => /^VITE_(?:SUPABASE_.*(?:SERVICE[_-]?ROLE|SECRET)|OWNER_EMAIL|OWNER_OTP_SECRET|RESEND_API_KEY|TURNSTILE_.*SECRET)/i.test(key) && env[key])) {
    throw new Error("Owner authentication secrets and the owner email must stay outside VITE_ variables.");
  }
  if (env.VITE_SUPABASE_PUBLISHABLE_KEY && !env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith("sb_publishable_")) {
    throw new Error("VITE_SUPABASE_PUBLISHABLE_KEY must contain a Supabase publishable key.");
  }
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ }] } } } },
  };
});
