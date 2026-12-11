import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

function contactEmailDevPlugin() {
  const handler = async (req: any, res: any) => {
    if (req.method !== "POST") {
      res.statusCode = 405;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Method not allowed" }));
      return;
    }

    let body = "";
    req.on("data", (chunk: any) => {
      body += chunk;
    });

    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        const { name, email, phone, category, message } = data;

        if (!name || !email || !message) {
          res.statusCode = 400;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "कृपया नाम, ईमेल और संदेश भरें।" }));
          return;
        }

        const { sendContactEmail } = await import("./server/mailService.js");
        const info = await sendContactEmail({ name, email, phone, category, message });

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            success: true,
            message: "संदेश सफलतापूर्वक भेज दिया गया है!",
            messageId: info.messageId,
          })
        );
      } catch (err: any) {
        console.error("Vite Contact API Error:", err);
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ error: err?.message || "ईमेल भेजने में असमर्थ। कृपया पुनः प्रयास करें।" }));
      }
    });
  };

  return {
    name: "contact-email-dev-plugin",
    configureServer(server: any) {
      server.middlewares.use("/api/contact", handler);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use("/api/contact", handler);
    },
  };
}

function sitemapDevPlugin() {
  const handler = async (req: any, res: any) => {
    try {
      const { generateSitemap } = await import("./scripts/generate-sitemap.js");
      const result = await generateSitemap();
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(result));
    } catch (err: any) {
      console.error("Vite Sitemap API Error:", err);
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: err?.message || "Failed to generate sitemap" }));
    }
  };

  return {
    name: "sitemap-dev-plugin",
    configureServer(server: any) {
      server.middlewares.use("/api/generate-sitemap", handler);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use("/api/generate-sitemap", handler);
    },
  };
}

function cricketDevPlugin() {
  const handler = async (req: any, res: any) => {
    try {
      const reqUrl = new URL(req.url || "/", "http://localhost");
      const { getCricketFeed, getCricketMatchDetail } = await import("./server/cricketService.js");
      const matchId = reqUrl.pathname.replace(/^\/+/, "");

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");

      if (matchId) {
        const detail = await getCricketMatchDetail(matchId);
        res.end(JSON.stringify(detail));
        return;
      }

      const forceRefresh = reqUrl.searchParams.get("refresh") === "1";
      const feed = await getCricketFeed({ forceRefresh });
      res.end(JSON.stringify(feed));
    } catch (err: any) {
      console.error("Vite Cricket API Error:", err);
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: err?.message || "Failed to fetch cricket data" }));
    }
  };

  return {
    name: "cricket-dev-plugin",
    configureServer(server: any) {
      server.middlewares.use("/api/cricket", handler);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use("/api/cricket", handler);
    },
  };
}

function jobsDevPlugin() {
  const handler = async (req: any, res: any) => {
    try {
      const reqUrl = new URL(req.url || "/", "http://localhost");
      const { getJobsFeed, getJobDetail } = await import("./server/jobsService.js");
      const jobId = decodeURIComponent(reqUrl.pathname.replace(/^\/+/, ""));
      const targetUrl = reqUrl.searchParams.get("url") || "";

      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store, max-age=0");

      if (jobId) {
        const detail = await getJobDetail(jobId, targetUrl);
        res.end(JSON.stringify(detail));
        return;
      }

      const forceRefresh = reqUrl.searchParams.get("refresh") === "1";
      const feed = await getJobsFeed({ forceRefresh });
      res.end(JSON.stringify(feed));
    } catch (err: any) {
      console.error("Vite Jobs API Error:", err);
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: err?.message || "Failed to fetch Sarkari Jobs data" }));
    }
  };

  return {
    name: "jobs-dev-plugin",
    configureServer(server: any) {
      server.middlewares.use("/api/jobs", handler);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use("/api/jobs", handler);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    contactEmailDevPlugin(),
    sitemapDevPlugin(),
    cricketDevPlugin(),
    jobsDevPlugin(),
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "favicon.ico",
        "favicon-48x48.png",
        "favicon-32x32.png",
        "apple-touch-icon.png",
        "pwa-icon.svg",
        "pwa-64x64.png",
        "pwa-192x192.png",
        "pwa-512x512.png",
        "maskable-icon-512x512.png",
        "og-image.jpg",
        "og-image.png",
        "robots.txt",
        "ads.txt",
        "sitemap.xml",
      ],
      manifest: {
        name: "Nohar Vikash Manch — Village Digital Portal",
        short_name: "Nohar Vikash",
        description:
          "NoharVikashManch is the digital platform of Village Nohar, Madhepura, Bihar. Community development, festivals, and sports.",
        theme_color: "#169a4a",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/pwa-64x64.png",
            sizes: "64x64",
            type: "image/png",
          },
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/maskable-icon-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
        shortcuts: [
          {
            name: "त्योहार (Festivals)",
            short_name: "Festivals",
            description: "View Village Festivals",
            url: "/festivals",
            icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }],
          },
          {
            name: "रामनवमी (Ramnavami)",
            short_name: "Ramnavami",
            description: "Ramnavami Mahotsav",
            url: "/ramnavami",
            icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }],
          },
          {
            name: "खेल क्लब (Sports Club)",
            short_name: "Sports",
            description: "Village Sports & Tournaments",
            url: "/sports",
            icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }],
          },
          {
            name: "सहयोग / दान (Donation)",
            short_name: "Donation",
            description: "Support Village Development",
            url: "/donation",
            icons: [{ src: "/pwa-192x192.png", sizes: "192x192" }],
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//, /^\/\.netlify\//, /^\/sitemap\.xml$/, /^\/ads\.txt$/, /^\/robots\.txt$/],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,jpg,jpeg,woff2}"],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365, // 1 year
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "gstatic-fonts-cache",
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/.*/i,
            handler: "NetworkFirst",
            options: {
              cacheName: "supabase-api-cache",
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24, // 1 day
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
