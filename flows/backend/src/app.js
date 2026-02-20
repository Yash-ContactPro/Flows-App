/**
 * app.js
 * ---------------------------------------------------
 * Purpose:
 *  - Create and configure the Express application
 *  - Setup middlewares, CORS, JSON parsing
 *  - Define API routes and error handling
 *
 * Best Practices:
 *  - Centralized route handling
 *  - Configurable CORS for security
 *  - Graceful 404 and error handling
 *  - Stack traces only in non-production environments
 */

import express from "express";
import cors from "cors";
import userRouter from "./routes/user.routes.js"; // User-related routes
import cookieParser from "cookie-parser"
import flowsRouter from "./routes/flows.routes.js";
import smtpRouter from "./routes/smtp.routes.js";
import templateRouter from "./routes/template.routes.js";
import passwordUpdateTemplate from "./routes/passwordUpdate.routes.js";
import redisRouter from "./routes/redis.routes.js";
import contactPro from "./routes/contactPro.routes.js";
import roleRoutes from "./routes/role.routes.js";
import conversationStorageSettingsRoutes from "./routes/conversationStorageSettings.routes.js";
import retentionPolicyRoutes from "./routes/retentionPolicy.routes.js";
import channelRouter from "./routes/channel.Routes.js";
import themeRouter from "./routes/themeSetting.routes.js";
import tableRouter from "./routes/table.route.js";
import mongoose from "mongoose";
import { getAllTablesWithColumns,getTableColumns, retrieveData } from "./controllers/table.controller.js";

import sinchRouter from "./routes/sinchDashboard.routes.js";
import dotenv from "dotenv";
// import { getDbConnection } from "./controllers/table.controller.js";
import dbSettingRouter from "./routes/databaseSettings.routes.js";
import reportRouter from "./routes/report.routes.js";
dotenv.config({ override: true });
const app = express();


/**
 * =========================
 * MIDDLEWARES
 * =========================
 */

/**
 * CORS Configuration
 * ---------------------------------------------------
 */
const allowedOrigins = [
  "https://demo.flows.me",
  "http://localhost",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5000",
  "https://build.flows.contactpro.me",
  "https://manage.flows.contactpro.me"
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS blocked: ${origin}`));
    }
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true
}));

/**
 * HTTP-only cookie parser
 * ---------------------------------------------------
 */
app.use(cookieParser());

/**
 * Body Parsing Middleware
 * ---------------------------------------------------
 * Parses incoming JSON requests and URL-encoded form data.
 * Extended: true allows nested objects in URL-encoded data.
 */
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));


/**
 * =========================
 * ROUTES
 * =========================
 */

// Health check / root endpoint

app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

app.get("/", (req, res) => {
  res.send("<h1 style='text-align:center; margin-top:100px; color:green;'>API is running... 🚀</h1>");
});


app.get("/:dbName/user-tables-with-columns", getAllTablesWithColumns);


app.get("/:dbName/user-collections", async (req, res) => {
  try {
    
  console.log("Received request for collections in DB:", req.params.dbName);
    const apiKey = req.headers["x-api-key"];

    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
      return res.status(401).json({
        error: "Unauthorized",
        message: "Invalid or missing API key",
      });
    }
    const { dbName } = req.params;

    if (!dbName) {
      return res.status(400).json({
        success: false,
        message: "DB Name is required in request body",
      });
    }
   
    // Switch DB using mongoose
   let db = mongoose.connection.db;

// ✅ Native MongoDB call
const collections = await db
  .listCollections(
    { name: /^usr_/ }, // only collections starting with usr_
    { nameOnly: true }
  )
  .toArray();

    const collectionNames = collections.map((c) => c.name);

    return res.json({
      success: true,
      dbName,
      collections: collectionNames,
    });
  } catch (error) {
    console.error("Error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch collections",
      error: error.message,
    });
  }
});

app.get("/:dbName/user-collections/:collectionName/columns", getTableColumns);

app.post('/:dbName/user-collections/:collectionName',express.json(),express.urlencoded({ extended: true }),retrieveData);


// Mount user routes at /api/users
app.use("/users",express.json(),express.urlencoded({ extended: true }), userRouter);

// Mount flows routes at /api/flows
app.use("/flows",express.json(),express.urlencoded({ extended: true }), flowsRouter);
app.use("/settings",express.json(),express.urlencoded({ extended: true }), smtpRouter);
app.use("/templates",express.json(),express.urlencoded({ extended: true }), templateRouter);
app.use("/passwordUpdate",express.json(),express.urlencoded({ extended: true }), passwordUpdateTemplate);
app.use("/redis",express.json(),express.urlencoded({ extended: true }), redisRouter);
app.use("/settings",express.json(),express.urlencoded({ extended: true }), contactPro);
app.use("/settings",express.json(),express.urlencoded({ extended: true }), conversationStorageSettingsRoutes);
app.use("/settings",express.json(),express.urlencoded({ extended: true }), retentionPolicyRoutes);
app.use("/settings",express.json(),express.urlencoded({ extended: true }), themeRouter);
app.use("/roles",express.json(),express.urlencoded({ extended: true }), roleRoutes);
app.use("/channels",express.json(),express.urlencoded({ extended: true }), channelRouter);
app.use("/tables",express.json(),express.urlencoded({ extended: true }), tableRouter);
app.use("/sinch",express.json(),express.urlencoded({ extended: true }), sinchRouter);
app.use("/settings",express.json(),express.urlencoded({ extended: true }), dbSettingRouter);
app.use("/conversations",express.json(),express.urlencoded({ extended: true }), reportRouter);



// /**
//  * =========================
//  * 404 HANDLER
//  * =========================
//  * Triggered when no route matches the request
//  * Passes error to the centralized error handler
//  */
// app.use((req, res, next) => {
//   const error = new Error(`Not Found - ${req.originalUrl}`);
//   res.status(404);  // Set HTTP status for 404
//   next(error);      // Forward to error handler below
// });


/**
 * =========================
 * CENTRALIZED ERROR HANDLER
 * =========================
 * Captures all errors thrown in routes or middleware
 * Provides consistent error response
 */
app.use((err, req, res, next) => {
  // If no status code set, default to 500
  const statusCode = err.statusCode || 500;

  // Log error server-side for monitoring/debugging
  console.error("❌ Error:", err.message);

  // Send response to client
  res.status(statusCode).json({
    success: false,
    message: err.message
  });
});


export default app;
