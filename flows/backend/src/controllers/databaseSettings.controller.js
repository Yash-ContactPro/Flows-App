import DatabaseSettings from "../models/databaseSettings.model.js";
import connectDB from "../config/database.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";

// ----------------------
// GET DATABASE SETTINGS
// ----------------------
export const getDatabaseSettings = async (req, res) => {
  try {
    const settings = await DatabaseSettings.findOne();



    if (!settings) {
      return res.status(404).json({
        success: false,
        message: "No database settings found in the system.",
      });
    }
    
    // Return data excluding the password
    const responseData = {
      ...settings.toObject(),
      DB_PASSWORD: undefined, // Hide password in response
    };

    const { DB_USERNAME, DB_PASSWORD, DB_HOST, DB_NAME, DB_PORT } = settings;

    // Fixed: Removed trailing slash before query, set authSource to 'admin' (common default)
    const MongoConnectionString = `mongodb://${encodeURIComponent(DB_USERNAME)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${DB_NAME}?authSource=admin`;
    const conn = mongoose.connection;
    let IssameConnectionAsSaved = false;
    if(conn.host == DB_HOST && conn.name == DB_NAME && conn.port == Number(DB_PORT)){
      if(process.env.MONGO_URI == MongoConnectionString)
      IssameConnectionAsSaved = true;
    }

    return res.status(200).json({
      success: true,
      connectionString: MongoConnectionString,
      data: responseData,
      sameConnectionAsSaved: IssameConnectionAsSaved,
    });
  } catch (error) {
    console.error("Error generating connection string:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch database settings",
      error: error.message || "Unknown error",
    });
  }
};

async function validateCredentials(uri) {
  let tempConn;

  try {
    tempConn = await mongoose
      .createConnection(uri, {
        serverSelectionTimeoutMS: 4000,
        connectTimeoutMS: 4000,
      })
      .asPromise();

    // if connected → credentials valid
    return {
      valid: true,
      message: "Credentials are valid",
    };
  } catch (err) {
    return {
      valid: false,
      message: "Invalid database credentials",
      error: err.message,
    };
  } finally {
    if (tempConn) {
      await tempConn.close();
    }
  }
}
// ----------------------
// SAVE / UPDATE SETTINGS
// ----------------------
export const saveDatabaseSettings = async (req, res) => {
  const currentUser = req.user;

  if (currentUser) {
    if (currentUser.role.name !== "super-admin") {
      return res.status(403).json({ message: "Unauthorized!" });
    }
  }

  try {
    const { DB_HOST, DB_NAME, DB_USERNAME, DB_PASSWORD, DB_PORT } = req.body;

    if (!DB_HOST || !DB_NAME || !DB_USERNAME || !DB_PASSWORD || !DB_PORT) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Validate DB_PORT is a number and within range
    const portNumber = Number(DB_PORT);
    if (isNaN(portNumber) || portNumber <= 0 || portNumber > 65535) {
      return res.status(400).json({
        success: false,
        message: "Port must be a valid number between 1 and 65535",
      });
    }

   

    let settings = await DatabaseSettings.findOne();

    if (settings) {
      // Update existing
      settings.DB_HOST = DB_HOST;
      settings.DB_NAME = DB_NAME;
      settings.DB_USERNAME = DB_USERNAME;
      settings.DB_PASSWORD = DB_PASSWORD;
      settings.DB_PORT = DB_PORT;
    } else {
      // Create new
      settings = new DatabaseSettings({
        DB_HOST,
        DB_NAME,
        DB_USERNAME,
        DB_PASSWORD,
        DB_PORT,
      });
    }
    await settings.save();
    
     // Connection string
    const MongoConnectionString = `mongodb://${encodeURIComponent(DB_USERNAME)}:${encodeURIComponent(DB_PASSWORD)}@${DB_HOST}:${DB_PORT}/${DB_NAME}?authSource=admin`;

    let dbCridentialCheckCount = 0;
    const db = mongoose.connection.db;
    const userCheck = await db.admin().command({
      usersInfo: DB_USERNAME,
    });

    const userExists = userCheck.users.length > 0;

    if (!userExists) {

      return res.status(400).json({
        success: false,
        message: "Invalid database credentials: user does not exist.",
      });
    }

    const adminDb = db.admin();
    const DBCheckResult = await adminDb.listDatabases();

    const DBexists = DBCheckResult.databases.find((d) => d.name === DB_NAME);

    if (!DBexists) {
      return res.status(400).json({
        success: false,
        message: "Invalid database credentials: DB does not exist.",
      });
    }

    const result = await validateCredentials(MongoConnectionString);

    if(result && !result.valid){
      return res.status(400).json({
        success: false,
        message: "Invalid database credentials.",
      });
    }


    try {
      // Try connecting to the database with the new settings

      // Ensure we are pointing to the root .env fil

      const envPath = path.resolve(process.cwd(), ".env");

      console.log("Current working directory:", process.cwd());
      console.log("Target .env path:", envPath);
      console.log("File exists before?", fs.existsSync(envPath));

      let env = "";
      try {
        env = fs.readFileSync(envPath, "utf8");
        console.log("Original content length:", env.length);
      } catch (e) {
        console.log("Cannot read file →", e.message);
      }

      const regex = /^MONGO_URI=.*/m;

      let newEnv = env;

      if (regex.test(env)) {
        newEnv = env.replace(regex, `MONGO_URI=${MongoConnectionString}`);
        console.log("→ Replaced existing line");
      } else {
        newEnv = env.trimEnd() + `\nMONGO_URI=${MongoConnectionString}\n`;
        console.log("→ Appended new line");
      }

      // Show what we PLAN to write
      console.log("─── Content that will be written ───");
      // console.log(newEnv);
      console.log("───────────────────────────────");

      try {
        fs.writeFileSync(envPath, newEnv, "utf8");
      } catch (err) {
        console.error("Write failed:", err.message);
      }

      console.log("Environment file updated successfully.");

    

      await connectDB(MongoConnectionString);
      if (mongoose.connection.readyState === 1) settings.STATUS = true;
      else settings.STATUS = true;

      await settings.save();

      return res.status(200).json({
        success: true,
        message: "Database settings saved successfully",
        data: settings,
      });
    } catch (err) {
      // Connection failed, mark status false but still save the settings
      settings.STATUS = false;
      await settings.save();

      console.error("Database connection failed:", err);

      return res.status(500).json({
        success: false,
        message: "Failed to connect to the database with provided settings",
        error: err.message || "Unknown error",
      });
    }
  } catch (error) {
    console.error("Error saving database settings:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to save database settings",
      error: error.message || "Unknown error",
    });
  }
};
