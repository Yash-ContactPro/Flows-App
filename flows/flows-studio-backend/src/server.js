/**
 * server.js - Dedicated FLOWS_STUDIO Microservice
 * ---------------------------------------------------
 * Running on Express 4.x for maximum stability.
 * * Features:
 * - Helmet for security headers
 * - Compression for performance
 * - JWT-based RBAC via httpAdminMiddleware
 * - Automated persistent directory management
 * - Enterprise-grade graceful shutdown logic
 */

import dotenv from "dotenv";
dotenv.config();

import express from "express";
import http from "http";
import RED from "node-red";
import path from "path";
import fs from "fs";
import helmet from "helmet";
import compression from "compression";
import jwt from "jsonwebtoken";
import { fileURLToPath } from "url";
import { dirname } from "path";

// --- CONFIGURATION ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PORT = process.env.STUDIO_PORT || 8000; // Separate port for FLOWS_STUDIO
const NODE_ENV = process.env.NODE_ENV || "development";

const app = express();
const server = http.createServer(app);

// --- SECURITY AND PERFORMANCE MIDDLEWARE ---
app.use(helmet({ contentSecurityPolicy: false })); // Helmet for security
app.use(compression()); // Gzip compression
   
// app.get("/", (req, res) => {
//   res.send("<h1 style='text-align:center; margin-top:100px; color:green;'>FLOWS STUDIO API is running... 🚀</h1>");
// });

// --- FLOWS_STUDIO STORAGE SETUP ---
const userDir = path.join(__dirname, "../data");
if (!fs.existsSync(userDir)) {
  fs.mkdirSync(userDir, { recursive: true });
}

// --- FLOWS_STUDIO SETTINGS ---
const settings = {
  // httpAdminRoot: "/studio",
  // httpNodeRoot: "/",
  userDir: userDir,
  functionExternalModules: true,
  flowFile: "flows.json",
  credentialSecret: process.env.RED_CREDENTIAL_SECRET || "a-secure-random-string",
  
  logging: {
    console: {
      level: NODE_ENV === "production" ? "info" : "debug",
      metrics: false,
      audit: false,
    },
  },
  // Role-Based Access Control Middleware
 httpAdminMiddleware: function (req, res, next) {

    const isWriteAction = ["POST", "PUT", "DELETE"].includes(req.method);
    if (!isWriteAction) return next();

    // Parse Cookies manually (or use req.cookies if cookie-parser is in app.js)
    const cookies = {};
    if (req.headers.cookie) {
      req.headers.cookie.split(";").forEach((c) => {
        const [k, ...v] = c.trim().split("=");
        cookies[k] = decodeURIComponent(v.join("="));
      });
    }

    const token = cookies["access_token"];
    if (!token) return next();

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // If user is restricted, block all modification paths
      if (decoded.role === "restricted-user") {
        
        // Block Deployments
        if (req.path === "/flows" && req.headers["x-node-red-deploy"]) {
          return res.status(403).send("Account restricted. Deploy disabled.");
        }

        // Block Flow/Tab modifications
        if (req.path === "/flow" || req.path.match(/^\/flow\/[a-f0-9]+$/)) {
          return res.status(403).send("Cannot modify flow tabs.");
        }

        // Block Palette management
        if (req.path.startsWith("/nodes") && req.method !== "GET") {
          return res.status(403).send("Palette management disabled.");
        }

        // Default block for other write actions
        return res.status(403).send("This account has read-only permissions.");
      }
      
      next();
    } catch (err) {
      next(); // Fail soft to let FLOWS_STUDIO handle its own auth if necessary
    }
  },
    editorTheme: {
    page: {
      css: path.join(__dirname, "public/style.css"),
      scripts: path.join(__dirname, "public/script.js"),
    },
    header: { title: " ", image: false },
    tours: false,
    menu: { "menu-item-help": false },
  },
};
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

/**
 * Route Guard: Prevent direct browser access to /studio
 * Forces FLOWS_STUDIO to be viewed only within your React Iframe
 */
app.get("/", (req, res, next) => {
  if (req.headers["sec-fetch-dest"] === "iframe") {
    return next();
  }
  return res.redirect("/");
});

// --- STARTUP LOGIC ---
const start = async () => {
  try {
    // 1. Initialize FLOWS_STUDIO
    RED.init(server, settings);

    // 2. Mount Routes
    app.use('/', RED.httpAdmin);
    app.use('/', RED.httpNode);

    // 3. Start Server & Runtime
    server.listen(PORT, () => {
      console.log(`\x1b[32m%s\x1b[0m`, `[SYSTEM] FLOWS_STUDIO Microservice running on port: ${PORT}`);
      console.log(`[SYSTEM] Environment: ${NODE_ENV}`);
    });

    await RED.start();
    console.log(`\x1b[34m%s\x1b[0m`, `[RUNTIME] FLOWS_STUDIO Engine started successfully`);



  } catch (error) {
    console.error(`\x1b[31m%s\x1b[0m`, `[FATAL] Startup failed: ${error.message}`);
    process.exit(1);
  }
};

start();

// --- GRACEFUL SHUTDOWN ---
const shutdown = async (signal) => {
  console.log(`\n[SYSTEM] ${signal} received. Starting graceful shutdown...`);
  
  try {
    if (RED) await RED.stop();
    server.close(() => {
      console.log("[SYSTEM] HTTP Server closed.");
      process.exit(0);
    });
  } catch (err) {
    console.error("[SYSTEM] Error during shutdown:", err);
    process.exit(1);
  }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));