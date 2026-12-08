// ReCare — HTTPS dev config.
//
// `npm run dev:https` serves the frontend on https://localhost:5173.
// The @vitejs/plugin-basic-ssl plugin generates a self-signed dev cert
// IN MEMORY every time the server starts — no private key or cert file
// is written to disk and nothing is committed to the repo. Your browser
// will warn about the cert the first time: accept it (it is your own
// local dev server) or, better, trust the ASP.NET dev cert once with
// `dotnet dev-certs https --trust` (see README).
//
// Plain HTTP is still the default: `npm run dev` uses vite.config.ts.
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), basicSsl()],
  server: {
    port: 5173,
    host: 'localhost',
  },
})
