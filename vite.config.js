import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Added to the built page only, because the dev server needs inline scripts.
const csp = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob: https://*.supabase.co; connect-src 'self' https://*.supabase.co; base-uri 'none'; form-action 'self'";
const security = { name: 'csp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' }] };
// base './' lets the same build work at username.github.io/repo/, on a custom domain or on Netlify.
export default defineConfig({ base: './', plugins: [react(), security] });
