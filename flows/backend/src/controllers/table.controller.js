/**
 * ============================================================================
 * TABLE CONTROLLER MODULE
 * ============================================================================
 *
 * This controller handles dynamic table (MongoDB collection) management.
 * Features include:
 * - Creating and managing user-prefixed collections (usr_*)
 * - CRUD operations on table records with flexible schema support
 * - Advanced querying with filters, projections, sorting, and limits
 * - Bulk insert operations from CSV/JSON data
 * - Table renaming and deletion with metadata cleanup
 * - Type validation and schema inference from documents
 * - Duplicate prevention for record insertion
 * - Support for both primary and secondary database connections
 *
 * All user-created tables are prefixed with "usr_" to distinguish them from
 * system tables. Schema metadata is stored in "__table_schemas" collection.
 *
 * ============================================================================
 */

import mongoose from "mongoose";
import { buildMongooseSchema } from "../utils/typeCheck.js";
import { getNextId } from "../utils/counters.js";
import crypto from "crypto";
import { parse } from "csv-parse/sync"; // Synchronous CSV parser for batch processing


/**
 * Retrieves all user-created tables (collections) from MongoDB.
 * Only returns collections with "usr_" prefix to exclude system collections.
 *
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @returns {JSON} Array of table names with success status
 */
export const getTables = async (req, res) => {
  try {
    const collections = await mongoose.connection.db
      .listCollections({ name: { $regex: /^usr_/ } })
      .toArray();

    const names = collections.map((c) => c.name);

    res.status(200).json({
      success: true,
      data: names,
    });
  } catch (error) {
    console.error("Error fetching collections:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch collections",
    });
  }
};

/**
 * Maps user-friendly column types to Mongoose schema types.
 * Used when creating table schemas to ensure type consistency.
 */
const typeMap = {
  text: String, // String/text data
  numeric: Number, // Integer or floating-point numbers
  boolean: Boolean, // True/false values
  timestamp: Date, // Date and time values
  json: mongoose.Schema.Types.Mixed, // Flexible JSON objects
  email: String, // Email address strings
  url: String, // URL/URI strings
  phone: String, // Phone number strings
};

/**
 * Normalizes field and table names for database storage.
 * Removes extra whitespace, converts to lowercase, and replaces spaces with underscores.
 *
 * @param {string} val - The value to normalize
 * @returns {string} Normalized name suitable for MongoDB collection/field names
 */
const normalizeName = (val = "") =>
  val.trim().replace(/\s+/g, "_").toLowerCase();

/**
 * Creates a new dynamically-generated table (MongoDB collection) with user-defined columns.
 *
 * Process:
 * 1. Validates and normalizes table name (adds "usr_" prefix)
 * 2. Validates column definitions (name, type, required status)
 * 3. Creates Mongoose schema with specified columns
 * 4. Creates the MongoDB collection
 * 5. Stores schema metadata in "__table_schemas" for future reference
 *
 * @param {Object} req - Express request with body containing tableName and columns array
 * @param {Object} res - Express response object
 * @returns {JSON} Created table metadata with schema information
 */
export const createTable = async (req, res) => {
  try {
    let { tableName, columns } = req.body;

    /* -------- Validate and normalize table name -------- */
    if (!tableName || typeof tableName !== "string") {
      return res.status(400).json({ error: "Table name is required" });
    }

    tableName = normalizeName(tableName);

    // Add "usr_" prefix if not already present
    if (!tableName.startsWith("usr_")) {
      tableName = `usr_${tableName}`;
    }

    /* -------- Validate columns array -------- */
    if (!Array.isArray(columns) || columns.length === 0) {
      return res.status(400).json({ error: "At least one column is required" });
    }

    const seenNames = new Set();
    const schemaDefinition = {};
    const jsonSchemaProperties = {};
    const requiredFields = [];

    // Process each column definition and build schema
    for (const col of columns) {
      if (!col?.name || !col?.type) {
        return res
          .status(400)
          .json({ error: "Each column must have name and type" });
      }

      const name = normalizeName(col.name);

      // Check for duplicate column names
      if (seenNames.has(name)) {
        return res
          .status(400)
          .json({ error: `Duplicate column name: ${name}` });
      }
      seenNames.add(name);

      // Validate column type exists in typeMap
      const mongooseType = typeMap[col.type];
      if (!mongooseType) {
        return res
          .status(400)
          .json({ error: `Unsupported column type: ${col.type}` });
      }

      // Add to Mongoose schema definition
      schemaDefinition[name] = { type: mongooseType };

      // Build JSON schema for documentation and validation
      jsonSchemaProperties[name] = {
        type:
          mongooseType === String
            ? "string"
            : mongooseType === Number
              ? "number"
              : mongooseType === Boolean
                ? "boolean"
                : mongooseType === Date
                  ? "string"
                  : "object",
      };

      // Track required fields for validation
      if (col.required === true) {
        requiredFields.push(name);
      }
    }

    /* -------- Enforce at least one required field -------- */
    if (requiredFields.length === 0) {
      return res.status(400).json({
        error: "At least one column must be required",
      });
    }

    /* -------- Check if table already exists -------- */
    const db = mongoose.connection.db;

    const existing = await db.listCollections({ name: tableName }).toArray();

    if (existing.length > 0) {
      return res.status(400).json({ error: "Table already exists" });
    }

    /* -------- Create Mongoose model -------- */
    const schema = new mongoose.Schema(schemaDefinition, {
      strict: false, // Allow additional fields beyond schema
      timestamps: true, // Auto-add createdAt and updatedAt
    });

    const conn = mongoose.connection;
    if (!conn.models[tableName]) {
      conn.model(tableName, schema, tableName);
    }

    /* -------- Create MongoDB collection -------- */
    await conn.createCollection(tableName);

    /* -------- Store schema metadata for future reference -------- */
    const jsonSchema = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      required: requiredFields,
      properties: jsonSchemaProperties,
      additionalProperties: true,
    };

    await db.collection("__table_schemas").insertOne({
      tableName,
      columns: columns.map((c) => ({
        name: normalizeName(c.name),
        type: c.type,
        required: Boolean(c.required),
      })),
      jsonSchema,
      createdAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      table: {
        name: tableName,
        columns,
        jsonSchema,
      },
    });
  } catch (err) {
    console.error("createTable error:", err);
    return res.status(500).json({ error: "Server error" });
  }
};

/**
 * Infers column definitions from documents in a MongoDB collection.
 * Analyzes document structure to determine field names, types, and required status.
 *
 * This is a fallback mechanism when schema metadata is not available.
 * It samples documents and determines the most common type for each field.
 *
 * @param {Object} db - MongoDB database connection
 * @param {string} collectionName - Name of the collection to analyze
 * @param {number} limit - Maximum number of documents to sample (default: 100)
 * @returns {Array} Array of inferred column objects with name, type, and required flag
 */
async function inferColumns(db, collectionName, limit = 100) {
  const docs = await db
    .collection(collectionName)
    .find({})
    .limit(limit)
    .toArray();

  if (!docs.length) {
    console.log("⚠️ No documents found for inference");
  }

  // Build statistics about fields across documents
  const fieldStats = {};
  const docCount = docs.length;

  docs.forEach((doc) => {
    Object.entries(doc).forEach(([key, value]) => {
      // Skip system fields
      if (["_id", "__v", "createdAt", "updatedAt"].includes(key)) return;

      if (!fieldStats[key]) {
        fieldStats[key] = { count: 0, types: {} };
      }

      fieldStats[key].count++;

      // Track the type of this field
      const type = inferType(value);
      fieldStats[key].types[type] = (fieldStats[key].types[type] || 0) + 1;
    });
  });

  // Convert statistics to column definitions
  return Object.entries(fieldStats).map(([name, stats]) => {
    // Use the most common type for this field
    const type = Object.entries(stats.types).sort((a, b) => b[1] - a[1])[0][0];

    return {
      name,
      type,
      required: stats.count === docCount, // Required if present in all documents
    };
  });
}

/**
 * Determines the data type of a value for schema inference.
 * Used when analyzing existing documents to create schema metadata.
 *
 * @param {*} value - The value to analyze
 * @returns {string} The inferred type ('numeric', 'text', 'boolean', 'date', 'array', 'object')
 */
function inferType(value) {
  if (value === null || value === undefined) return "text";

  if (typeof value === "number") return "numeric";
  if (typeof value === "string") return "text";
  if (typeof value === "boolean") return "boolean";
  if (value instanceof Date) return "date";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") return "object";

  return "text";
}

/**
 * Retrieves all user-created tables with their column definitions from a specific database.
 * Requires API key authentication for security.
 *
 * Uses two-tier approach:
 * 1. Tries to fetch schema metadata from "__table_schemas" collection
 * 2. Falls back to inferring columns from existing documents if metadata missing
 *
 * @param {Object} req - Express request with x-api-key header and dbName parameter
 * @param {Object} res - Express response object
 * @returns {JSON} Array of table objects with complete column information
 */
export const getAllTablesWithColumns = async (req, res) => {
  try {
    // Authenticate using API key
    const apiKey = req.headers["x-api-key"];
    console.log("API KEY:" + apiKey);

    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
      return res.status(401).json({
        success: false,
        message: "Invalid or missing API key",
      });
    }

    const { dbName } = req.params;

    if (!dbName) {
      return res.status(400).json({
        success: false,
        message: "DB Name is required",
      });
    }
    console.log("Received request for tables in DB:", dbName);
    const db = mongoose.connection.db;

    /* -------- Fetch all user-created collections (usr_*) -------- */
    const collections = await db
      .listCollections({ name: /^usr_/ }, { nameOnly: true })
      .toArray();

    if (!collections.length) {
      return res.json({
        success: true,
        tables: [],
        message: "No user tables found",
      });
    }

    /* -------- Process each collection in parallel -------- */
    const tablesData = await Promise.all(
      collections.map(async (col) => {
        const collectionName = col.name;

        let columns = [];

        /* ---- Try to get schema metadata first ---- */
        const schemaDoc = await db
          .collection("__table_schemas")
          .findOne({ tableName: collectionName });

        if (schemaDoc?.columns?.length) {
          columns = schemaDoc.columns;
        } else {
          /* ---- Fallback: infer columns from documents ---- */
          columns = await inferColumns(db, collectionName);
        }

        return {
          tableName: collectionName,
          columns,
        };
      }),
    );

    return res.status(200).json({
      success: true,
      dbName,
      tables: tablesData,
    });
  } catch (error) {
    console.error("getAllTablesWithColumns error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch tables with columns",
      error: error.message,
    });
  }
};

/**
 * Retrieves column definitions for a specific table.
 * Requires API key authentication for security.
 *
 * Returns columns from metadata if available, otherwise infers from document samples.
 *
 * @param {Object} req - Express request with collection name parameter and API key
 * @param {Object} res - Express response object
 * @returns {JSON} Table metadata including column definitions
 */
export const getTableColumns = async (req, res) => {
  try {
    // Authenticate request using API key
    const apiKey = req.headers["x-api-key"];
    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
      return res.status(401).json({
        error: "Unauthorized",
        message: "Invalid or missing API key",
      });
    }

    let { collectionName } = req.params;
    const { dbName } = req.params;

    // Validate collection name is provided and not empty
    if (!collectionName || !collectionName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Collection name is required",
      });
    }

    // Normalize collection name and add prefix if needed
    collectionName = collectionName.trim().toLowerCase();
    if (!collectionName.startsWith("usr_")) {
      collectionName = `usr_${collectionName}`;
    }

    let db = mongoose.connection.db;

    // Check if collection exists in the database
    const exists = await db.listCollections({ name: collectionName }).toArray();

    if (!exists.length) {
      return res.status(404).json({
        success: false,
        message: "Table not found",
      });
    }

    // Attempt to get schema metadata from system collection
    const schemaDoc = await db
      .collection("__table_schemas")
      .findOne({ tableName: collectionName });

    if (schemaDoc?.columns?.length) {
      return res.status(200).json({
        success: true,
        tableName: collectionName,
        columns: schemaDoc.columns,
        source: "metadata",
      });
    }

    // Fallback: infer column definitions from documents in collection
    const inferredColumns = await inferColumns(db, collectionName);

    console.log("Inferred columns:", inferredColumns);
    return res.status(200).json({
      success: true,
      tableName: collectionName,
      columns: inferredColumns,
      source: "inferred",
    });
  } catch (error) {
    console.error("getTableColumns error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};



/**
 * Resolves table columns by checking metadata first, then inferring from documents.
 * Helper function used by insert and other operations.
 *
 * @param {Object} db - MongoDB database connection
 * @param {string} tableName - Name of the table/collection
 * @returns {Object} Object with columns array and source ('metadata' or 'inferred')
 */
async function resolveTableColumns(db, tableName) {
  const schemaDoc = await db
    .collection("__table_schemas")
    .findOne({ tableName });

  if (schemaDoc?.columns?.length) {
    return {
      columns: schemaDoc.columns,
      source: "metadata",
    };
  }

  const inferred = await inferColumns(db, tableName);

  return {
    columns: inferred,
    source: "inferred",
  };
}

/**
 * Validates record data against the defined table schema.
 * Checks type correctness and field existence for each column.
 *
 * Type validation rules:
 * - numeric: Must be a number or numeric string
 * - text: Must be a string
 * - boolean: Accepts true/false, "true"/"false", 0/1, "0"/"1"
 * - date: Must be valid Date instance or parseable date string
 * - array: Must be an array
 * - object: Must be an object (not array)
 *
 * @param {Object} recordData - The record to validate
 * @param {Array} columns - Column definitions from schema
 * @throws {Error} If validation fails with descriptive message
 */
function validateRecordAgainstColumns(recordData, columns) {
  console.log(recordData);
  console.log(columns);
  if (!columns?.length) return; // allow flexible insert if no schema defined

  // Build a map of column names to types for quick lookup
  const columnMap = {};
  columns.forEach((col) => {
    columnMap[col.name] = col.type;
  });

  // Validate each field in the record
  for (const [key, value] of Object.entries(recordData)) {
    console.log(columnMap[key]);
    if (!columnMap[key]) continue; // ignore unknown fields outside schema

    const expectedType = columnMap[key];
    console.log(
      `Validating field '${key}' with value '${value}' against expected type '${expectedType}'`,
    );
    console.log("actual type:", typeof value);

    // Perform type-specific validation
    switch (expectedType) {
      case "numeric":
        // Accept numbers or numeric strings
        if (
          typeof value !== "number" &&
          (typeof value !== "string" || isNaN(parseFloat(value)))
        ) {
          throw new Error(`Field '${key}' must be numeric`);
        }
        break;

      case "text":
        // Must be a string
        if (typeof value !== "string") {
          throw new Error(`Field '${key}' must be text`);
        }
        break;

      case "boolean":
        // Accept multiple boolean representations
        if (![true, false, "true", "false", "1", "0", 1, 0].includes(value)) {
          throw new Error(`Field '${key}' must be boolean`);
        }
        break;

      case "date":
        // Accept Date objects or parseable date strings
        if (!(value instanceof Date) && isNaN(Date.parse(value))) {
          throw new Error(`Field '${key}' must be a valid date`);
        }
        break;

      case "array":
        // Must be an array
        if (!Array.isArray(value)) {
          throw new Error(`Field '${key}' must be an array`);
        }
        break;

      case "object":
        // Must be an object but not an array
        if (typeof value !== "object" || Array.isArray(value)) {
          throw new Error(`Field '${key}' must be an object`);
        }
        break;

      default:
        break;
    }
  }
}

/**
 * Checks if a record is completely empty or contains only empty values.
 * Used to prevent insertion of meaningless records.
 *
 * @param {Object} recordData - The record to check
 * @returns {boolean} True if record is completely empty or contains only empty values
 */
function isRecordCompletelyEmpty(recordData) {
  if (!recordData || Object.keys(recordData).length === 0) {
    return true;
  }

  // Check if all values are empty (null, undefined, empty string, empty array, empty object)
  return Object.values(recordData).every((value) => {
    if (value === null || value === undefined) return true;

    if (typeof value === "string" && value.trim() === "") {
      return true;
    }

    if (Array.isArray(value) && value.length === 0) {
      return true;
    }

    if (
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value).length === 0
    ) {
      return true;
    }

    return false;
  });
}

/**
 * Determines the appropriate database connection based on request headers.
 * Supports both primary and secondary database connections.
 *
 * Header: x-db-conn
 * Values: "primary" (default) or "secondary"
 *
 * @param {Object} req - Express request object with headers
 * @returns {Object} MongoDB database connection object
 */
// export const getDbConnection = (req) => {
//   const connType = (req.headers["x-db-conn"] || "primary").toLowerCase();
//   console.log("Connection type requested:", connType);
//   if (connType === "secondary") {
//     return secondaryConnection.db;
//   }

//   return mongoose.connection.db;
// };

/**
 * Ensures the "__table_schemas" system collection exists with proper indexing.
 * Called before schema operations to guarantee metadata storage is available.
 *
 * Creates the collection if missing and sets up a unique index on tableName.
 *
 * @param {Object} db - MongoDB database connection
 * @throws {Error} If collection creation or indexing fails
 */
export const ensureSchemaCollection = async (db) => {
  try {
    const collectionName = "__table_schemas";

    /* -------- Check if schema collection already exists -------- */
    const exists = await db.listCollections({ name: collectionName }).hasNext();

    /* -------- Create collection if it doesn't exist -------- */
    if (!exists) {
      await db.createCollection(collectionName);

      console.log(`✅ Created collection: ${collectionName}`);
    }

    /* -------- Ensure unique index on tableName field -------- */
    await db
      .collection(collectionName)
      .createIndex({ tableName: 1 }, { unique: true });
  } catch (err) {
    console.error("ensureSchemaCollection error:", err.message);
    throw err;
  }
};

/* -------------------------------------------------- */
/* TYPE VALIDATION                                    */
/* -------------------------------------------------- */
const typeValidators = {
  text: (v) => typeof v === "string",
  numeric: (v) => typeof v === "number" && !isNaN(v),
  boolean: (v) => typeof v === "boolean",
  timestamp: (v) => v instanceof Date && !isNaN(v),
  json: (v) => typeof v === "object" && v !== null,
  email: (v) => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  url: (v) =>
    typeof v === "string" &&
    /^(https?:\/\/)?([\w\d-]+\.)+[\w]{2,}(\/.*)?$/i.test(v),
  phone: (v) => typeof v === "string" && /^\+?\d{7,15}$/.test(v),
};

/* -------------------------------------------------- */
/* INSERT RECORD CONTROLLER                           */
/* -------------------------------------------------- */
/**
 * Inserts a new record into a user-defined table.
 * Includes validation, duplicate prevention, and timestamp management.
 *
 * Process:
 * 1. Authenticate using API key
 * 2. Validate table name and record data (not empty)
 * 3. Load or infer schema for the table
 * 4. Validate record fields against schema types
 * 5. Check for duplicates based on provided fields
 * 6. Insert record with automatic timestamps
 *
 * @param {Object} req - Express request with table name parameter and record data
 * @param {Object} res - Express response object
 * @returns {JSON} Inserted record with generated _id and timestamps
 */
export const insertRecord = async (req, res) => {
  try {
    // Authenticate request using API key
    const apiKey = req.headers["x-api-key"];

    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
      return res.status(401).json({
        error: "Unauthorized",
        message: "Invalid or missing API key",
      });
    }

    // Extract and validate input
    let { tableName } = req.params;
    const recordData = { ...req.body };

    if (!tableName || typeof tableName !== "string") {
      return res.status(400).json({ error: "Invalid table name" });
    }

    if (isRecordCompletelyEmpty(recordData)) {
      return res.status(400).json({
        error: "Record cannot be empty",
      });
    }

    // Normalize table name and add "usr_" prefix if needed
    tableName = tableName.trim().toLowerCase();
    if (!tableName.startsWith("usr_")) {
      tableName = `usr_${tableName}`;
    }

    // Get primary database connection
    const db = mongoose.connection.db;

    // Ensure system collection for schemas exists
    await ensureSchemaCollection(db);

    const schemaCollection = db.collection("__table_schemas");
    const dataCollection = db.collection(tableName);

    // Load existing schema or infer from collection documents
    let tableSchema = await schemaCollection.findOne({ tableName });

    if (!tableSchema || tableSchema.columns.length === 0) {
      // For new tables without metadata, infer columns from sample documents
      console.log("Inferring columns for new table");
      const inferredColumns = inferColumns(db, tableName);
      console.log("Inferred columns for new table:", inferredColumns);
      await schemaCollection.insertOne({
        tableName,
        columns: inferredColumns,
        version: 1,
        createdAt: new Date(),
      });

      tableSchema = await schemaCollection.findOne({ tableName });
    }

    if (!tableSchema?.columns?.length) {
      return res.status(500).json({
        error: "Table schema is invalid or corrupted",
      });
    }

    // Validate record against column types and constraints
    validateRecordAgainstColumns(recordData, tableSchema.columns);
    console.log("Record validation passed");

    // Check for duplicate records to prevent accidental duplicates
    const { _id, createdAt, updatedAt, ...dedupeFields } = recordData;

    if (Object.keys(dedupeFields).length > 0) {
      const existingRecord = await dataCollection.findOne(dedupeFields);

      // If an identical record already exists, return 409 Conflict
      if (existingRecord) {
        return res.status(409).json({
          success: false,
          message: "Please insert new record.",
          record: existingRecord,
        });
      }
    }

    // Prepare payload with automatic timestamps
    const insertPayload = {
      ...recordData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Insert into collection and get result with generated ID
    const result = await dataCollection.insertOne(insertPayload);

    return res.status(201).json({
      success: true,
      record: {
        _id: result.insertedId,
        ...insertPayload,
      },
    });
  } catch (err) {
    console.error("insertRecord error:", err);
    console.error(JSON.stringify(err));
    return res.status(500).json({
      success: false,
      message: err.message || "Server error",
    });
  }
};

/**
 * Retrieves all records from a specified table with associated column definitions.
 * Uses Mongoose lean() for performance (no full document hydration).
 *
 * @param {Object} req - Express request with table name parameter
 * @param {Object} res - Express response object
 * @returns {JSON} Array of records and their column definitions from schema
 */
export const getRecords = async (req, res) => {
  const { tableName } = req.params;

  // Validate table name is provided
  if (!tableName?.trim()) {
    return res.status(400).json({ error: "Table name is required" });
  }

  try {
    const conn = mongoose.connection;
    const db = conn.db;

    // Fetch schema metadata for column information
    const tableSchema = await db
      .collection("__table_schemas")
      .findOne({ tableName });

    if (!tableSchema) {
      return res.status(404).json({ error: "Table schema not found" });
    }

    const schemaColumns = tableSchema.columns || [];

    // Create dynamic Mongoose model without strict schema enforcement
    const schema = new mongoose.Schema({}, { strict: false });
    const Model =
      conn.models[tableName] || conn.model(tableName, schema, tableName);

    // Fetch all records and return with schema information
    const records = await Model.find({}).lean();

    return res.json({ records, columns: schemaColumns });
  } catch (err) {
    console.error("getRecords error:", err);
    return res.status(500).json({ error: "Failed to fetch records" });
  }
};

/**
 * Updates an existing record in a table.
 * Modifies fields of a record identified by its MongoDB _id.
 *
 * @param {Object} req - Express request with table name and record ID parameters
 * @param {Object} res - Express response object
 * @returns {JSON} Updated record data
 */
export const updateRecord = async (req, res) => {
  const { tableName, recordId } = req.params;
  const updateData = req.body;

  // Validate required parameters
  if (!tableName || !recordId)
    return res.status(400).json({ error: "Table name and record ID required" });

  try {
    const conn = mongoose.connection;
    // Create dynamic schema without strict mode
    const schema = new mongoose.Schema({}, { strict: false });
    const Model =
      conn.models[tableName] || conn.model(tableName, schema, tableName);

    // Update record and return new version
    const updated = await Model.findByIdAndUpdate(recordId, updateData, {
      new: true, // Return updated document
    });
    if (!updated) return res.status(404).json({ error: "Record not found" });

    res.json({ success: true, record: updated });
  } catch (err) {
    console.error("updateRecord error:", err);
    res.status(500).json({ error: "Failed to update record" });
  }
};

/**
 * Deletes a record from a table permanently.
 * Removes the document identified by its MongoDB _id.
 *
 * @param {Object} req - Express request with table name and record ID parameters
 * @param {Object} res - Express response object
 * @returns {JSON} Success confirmation
 */
export const deleteRecord = async (req, res) => {
  const { tableName, recordId } = req.params;

  // Validate required parameters
  if (!tableName || !recordId)
    return res.status(400).json({ error: "Table name and record ID required" });

  try {
    const conn = mongoose.connection;
    // Create dynamic schema without strict mode
    const schema = new mongoose.Schema({}, { strict: false });
    const Model =
      conn.models[tableName] || conn.model(tableName, schema, tableName);

    // Delete record by ID
    const deleted = await Model.findByIdAndDelete(recordId);
    if (!deleted) return res.status(404).json({ error: "Record not found" });

    res.json({ success: true, message: "Record deleted" });
  } catch (err) {
    console.error("deleteRecord error:", err);
    res.status(500).json({ error: "Failed to delete record" });
  }
};

/**
 * Deletes an entire table (collection) and its schema metadata.
 * Removes all records and the table definition.
 * Safely cleans up Mongoose model references.
 *
 * @param {Object} req - Express request with table name parameter
 * @param {Object} res - Express response object
 * @returns {JSON} Success confirmation
 */
export const deleteTable = async (req, res) => {
  const { tableName } = req.params;

  // Validate table name is provided
  if (!tableName?.trim()) {
    return res.status(400).json({ error: "Table name is required" });
  }

  try {
    const db = mongoose.connection.db;
    const conn = mongoose.connection;

    // Check if table exists before attempting deletion
    const exists = await db.listCollections({ name: tableName }).toArray();
    if (!exists.length) {
      return res.status(404).json({ error: "Table not found" });
    }

    // Drop the MongoDB collection
    await db.collection(tableName).drop();

    // Remove schema metadata (optional cleanup)
    await db
      .collection("__table_schemas")
      .deleteOne({ tableName })
      .catch(() => {});

    // Remove Mongoose model from cache to allow recreation
    if (conn.models[tableName]) {
      delete conn.models[tableName];
    }

    return res.json({
      success: true,
      message: "Table deleted successfully",
    });
  } catch (err) {
    console.error("deleteTable error:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to delete table",
    });
  }
};

/**
 * Renames an existing table (collection) to a new name.
 * Updates all references including schema metadata and Mongoose models.
 * Validates that the new name is not already in use.
 *
 * @param {Object} req - Express request with original table name and new name in body
 * @param {Object} res - Express response object
 * @returns {JSON} Success confirmation with new table name
 */
export const renameTable = async (req, res) => {
  const { tableName } = req.params;
  let { newName } = req.body;

  // Validate parameters
  if (!tableName?.trim()) {
    return res.status(400).json({ error: "Original table name required" });
  }

  if (!newName?.trim()) {
    return res.status(400).json({ error: "New table name required" });
  }

  // Normalize and add usr_ prefix to new name
  newName = newName.trim();
  newName = `usr_${newName.replace(/\s+/g, "_").toLowerCase()}`;
  try {
    const db = mongoose.connection.db;
    const conn = mongoose.connection;

    // Check that original table exists
    const existing = await db.listCollections({ name: tableName }).toArray();
    if (!existing.length) {
      return res.status(404).json({ error: "Table not found" });
    }

    // Check if new table name is already in use
    const conflict = await db.listCollections({ name: newName }).toArray();
    if (conflict.length) {
      return res.status(400).json({ error: "New table name already exists" });
    }

    // Perform the collection rename operation
    await db.collection(tableName).rename(newName);

    // Update schema metadata to reflect new table name
    await db
      .collection("__table_schemas")
      .updateOne({ tableName }, { $set: { tableName: newName } });

    // Remove old model from cache to prevent conflicts
    if (conn.models[tableName]) {
      delete conn.models[tableName];
    }

    return res.json({
      success: true,
      message: "Table renamed successfully",
    });
  } catch (err) {
    console.error("renameTable error:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to rename table",
    });
  }
};

/**
 * Executes advanced queries on a dynamic collection with complex filtering.
 * Supports multiple filters with AND/OR logic, field projection, sorting, and limits.
 * Requires API key authentication.
 *
 * Filter Format:
 * - Each filter specifies: column, operator, value, and logicalOp (for combining with next filter)
 * - Supports 20+ operators including: equals, contains, greaterThan, regex, in, etc.
 * - Special handling for phone numbers with fuzzy digit matching
 *
 * Query Building:
 * 1. Processes filters sequentially, building MongoDB query conditions
 * 2. Applies logical operators (AND/OR) to combine filter conditions
 * 3. Projects specified fields (or hides unselected ones)
 * 4. Sorts by specified fields with direction (1=asc, -1=desc)
 * 5. Limits result set to prevent performance issues
 *
 * @param {Object} req - Express request with collection name and query parameters
 *   - body.filters: Array of filter objects {column, operator, value, logicalOp}
 *   - body.projection: Array of field names to include
 *   - body.sort: Object with field names and sort direction (1 or -1)
 *   - body.limit: Maximum number of documents to return (default: 100, max: 10000)
 * @param {Object} res - Express response object
 * @returns {JSON} Array of matching documents and count
 */

export const retrieveData = async (req, res) => {
  try {
    // Authenticate using API key
    const apiKey = req.headers["x-api-key"];

    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
      return res.status(401).json({
        error: "Unauthorized",
        message: "Invalid or missing API key",
      });
    }

    const { collectionName } = req.params;
    const { filters, projection, sort, limit } = req.body;

    // Validate collection name to prevent injection attacks
    if (!collectionName || typeof collectionName !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid collection name",
      });
    }

    // Step 1: Build MongoDB query from filter array
    let mongoQuery = {};

    if (filters && Array.isArray(filters) && filters.length > 0) {
      console.log("Filters:", filters);

      // Validate first filter has required fields
      if (!isValidFilter(filters[0])) {
        return res.status(400).json({
          success: false,
          error: "Invalid filter format",
        });
      }

      // Start with the first filter as the base query
      mongoQuery = buildMongoCondition(filters[0]);

      // Process remaining filters, combining with AND/OR operators
      for (let i = 1; i < filters.length; i++) {
        const currentFilter = filters[i];
        const prevLogicalOp = filters[i - 1].logicalOp; // Get connector from previous filter

        if (!isValidFilter(currentFilter)) {
          return res.status(400).json({
            success: false,
            error: `Invalid filter at index ${i}`,
          });
        }

        const currentCondition = buildMongoCondition(currentFilter);

        // Combine with OR or AND based on previous filter's logicalOp
        if (prevLogicalOp === "OR") {
          mongoQuery = { $or: [mongoQuery, currentCondition] };
        } else {
          // Default to AND for all other cases
          mongoQuery = { $and: [mongoQuery, currentCondition] };
        }
      }
    }

    // Step 2: Build field projection object (determines which fields to include/exclude)
    const projectionObject = {};
    if (projection && Array.isArray(projection) && projection.length > 0) {
      // Validate all projection fields are non-empty strings
      const validProjection = projection.every(
        (field) => typeof field === "string" && field.trim().length > 0,
      );

      if (!validProjection) {
        return res.status(400).json({
          success: false,
          error: "Invalid projection fields",
        });
      }

      // Include specified fields
      projection.forEach((field) => {
        const trimmedField = field.trim();
        if (trimmedField) {
          projectionObject[trimmedField] = 1;
        }
      });

      // Exclude _id unless explicitly requested
      if (!projection.includes("_id")) {
        projectionObject["_id"] = 0;
      }
    }

    // Step 3: Build and validate sort object
    let sortObject = {};
    if (sort && typeof sort === "object" && Object.keys(sort).length > 0) {
      // Validate sort values are only 1 (ascending) or -1 (descending)
      for (const [key, value] of Object.entries(sort)) {
        if (value !== 1 && value !== -1) {
          return res.status(400).json({
            success: false,
            error: "Sort values must be 1 or -1",
          });
        }
        sortObject[key] = value;
      }
    }

    // Step 4: Validate and set limit to prevent excessively large result sets
    const limitValue = parseInt(limit) || 100;
    if (limitValue < 1 || limitValue > 10000) {
      return res.status(400).json({
        success: false,
        error: "Limit must be between 1 and 10000",
      });
    }

    const db = mongoose.connection.db;

    // Verify collection exists before querying
    const collections = await db
      .listCollections({ name: collectionName })
      .toArray();
    if (collections.length === 0) {
      return res.status(404).json({
        success: false,
        error: `Collection '${collectionName}' not found`,
      });
    }

    // Execute the query with all parameters
    const docs = await db
      .collection(collectionName)
      .find(mongoQuery)
      .project(projectionObject)
      .sort(sortObject)
      .limit(limitValue)
      .toArray();
    console.log(docs);
    return res.status(200).json({
      success: true,
      data: docs,
      count: docs.length,
    });
  } catch (error) {
    console.error("Query Error:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Internal server error",
    });
  }
};

/**
 * Validates a filter object structure.
 * Ensures all required fields are present and properly formatted.
 *
 * Required filter fields:
 * - column: Non-empty string
 * - operator: Valid operator name
 * - value: Any value (can be processed by buildMongoCondition)
 *
 * @param {Object} filter - The filter object to validate
 * @returns {boolean} True if filter is valid, false otherwise
 */
function isValidFilter(filter) {
  return (
    filter &&
    typeof filter === "object" &&
    typeof filter.column === "string" &&
    filter.column.trim().length > 0 &&
    typeof filter.operator === "string"
  );
}

/**
 * Intelligently casts string values to appropriate JavaScript types.
 * Handles boolean, null, and numeric conversions.
 *
 * Conversion rules (in order):
 * 1. null/undefined → returned as-is
 * 2. "true"/"false" (case-insensitive) → boolean
 * 3. "null" (case-insensitive) → null
 * 4. Numeric strings (integer or float) → number
 * 5. Everything else → returned as original value
 *
 * @param {*} value - Any value to potentially cast
 * @returns {*} Casted value with appropriate type
 */
function smartCast(value) {
  if (value === null || value === undefined) {
    return value;
  }

  const strValue = String(value).trim();

  // Check for boolean
  if (strValue.toLowerCase() === "true") return true;
  if (strValue.toLowerCase() === "false") return false;

  // Check for null
  if (strValue.toLowerCase() === "null") return null;

  // Check for number (integer or float)
  // Only cast if the ENTIRE string is a valid number
  if (/^-?\d+(\.\d+)?$/.test(strValue)) {
    const num = Number(strValue);
    if (!isNaN(num)) {
      return num;
    }
  }

  // Return as string (original value)
  return value;
}

/**
 * Converts a single filter row into MongoDB query syntax.
 * Builds appropriate MongoDB operators based on the filter's operator.
 * Includes smart type casting and special handling for specific field types (e.g., phone numbers).
 *
 * Supported operators:
 * Equality: equals, notEquals
 * Comparison: greaterThan, greaterOrEqual, lessThan, lessOrEqual
 * String: contains, startsWith, endsWith, regex
 * Array: in, nin, all, size
 * Existence: exists, isEmpty, isNotEmpty
 * Type: isNumber, isString, isBoolean, isArray, isObject
 *
 * Special handling:
 * - Phone fields (p_num): Fuzzy digit matching ignores formatting
 * - Regex values: Wrapped in try-catch to prevent invalid pattern errors
 * - Array operators: Values split by comma and trimmed
 *
 * @param {Object} f - Filter object with column, operator, and value
 * @returns {Object} MongoDB query condition object
 */
function buildMongoCondition(f) {
  const col = f.column.trim();
  const op = f.operator;
  let val = f.value;

  // Handle undefined/null values by converting to empty string
  if (val === undefined || val === null) {
    val = "";
  }

  // Special handling for phone number fields: allows fuzzy matching ignoring formatting
  const isPhoneField = col === "p_num";

  switch (op) {
    // === EQUALITY OPERATORS ===
    case "equals":
      if (isPhoneField) {
        // Fuzzy phone matching: extracts digits and creates regex allowing any formatting between them
        // Example: "+1-555-1234" becomes regex for 15551234 with optional separators
        const digits = String(val).replace(/\D/g, "");

        if (digits.length > 0) {
          // Build regex: "123" becomes "^[^\d]*1[^\d]*2[^\d]*3[^\d]*$"
          const fuzzyDigits = digits.split("").join("[^\\d]*");
          return {
            [col]: { $regex: `^[^\\d]*${fuzzyDigits}[^\\d]*$`, $options: "i" },
          };
        }
      }
      return { [col]: { $eq: smartCast(val) } };

    case "notEquals":
      return { [col]: { $ne: smartCast(val) } };

    // === COMPARISON OPERATORS (numeric) ===
    case "greaterThan":
      return { [col]: { $gt: Number(val) } };

    case "greaterOrEqual":
      return { [col]: { $gte: Number(val) } };

    case "lessThan":
      return { [col]: { $lt: Number(val) } };

    case "lessOrEqual":
      return { [col]: { $lte: Number(val) } };

    // === STRING OPERATORS (case-insensitive) ===
    case "contains":
      // Matches if field contains the value anywhere (case-insensitive)
      return { [col]: { $regex: String(val), $options: "i" } };

    case "startsWith":
      // Matches if field starts with the value (case-insensitive)
      return {
        [col]: { $regex: `^${escapeRegex(String(val))}`, $options: "i" },
      };

    case "endsWith":
      // Matches if field ends with the value (case-insensitive)
      return {
        [col]: { $regex: `${escapeRegex(String(val))}$`, $options: "i" },
      };

    case "regex":
      // User-provided regex pattern (with error handling)
      try {
        return { [col]: { $regex: String(val) } };
      } catch (e) {
        // Invalid regex pattern: return condition that matches nothing
        return { [col]: { $regex: /(?!)/ } };
      }

    // === ARRAY OPERATORS ===
    case "in": {
      // Matches if field value is in the provided comma-separated array
      const arr = String(val)
        .split(",")
        .map((s) => smartCast(s.trim()));
      return { [col]: { $in: arr } };
    }

    case "nin": {
      // Matches if field value is NOT in the provided comma-separated array
      const arr = String(val)
        .split(",")
        .map((s) => smartCast(s.trim()));
      return { [col]: { $nin: arr } };
    }

    case "all": {
      // For array fields: matches if field contains all the provided values
      const arr = String(val)
        .split(",")
        .map((s) => smartCast(s.trim()));
      return { [col]: { $all: arr } };
    }

    case "size":
      // For array fields: matches if array has exactly N elements
      return { [col]: { $size: parseInt(val) || 0 } };

    // === EXISTENCE OPERATORS ===
    case "exists": {
      // Checks if field exists (true) or doesn't exist (false)
      const existsVal = String(val).toLowerCase() === "true";
      return { [col]: { $exists: existsVal } };
    }

    case "isEmpty":
      // Matches if field is empty string, null, or doesn't exist
      return {
        $or: [{ [col]: "" }, { [col]: null }, { [col]: { $exists: false } }],
      };

    case "isNotEmpty":
      // Matches if field is not empty, not null, and exists
      return {
        $and: [
          { [col]: { $ne: "" } },
          { [col]: { $ne: null } },
          { [col]: { $exists: true } },
        ],
      };

    // === TYPE CHECKING OPERATORS ===
    case "isNumber":
      // Matches if field is a number type
      return { [col]: { $type: "number" } };

    case "isString":
      // Matches if field is a string type
      return { [col]: { $type: "string" } };

    case "isBoolean":
      // Matches if field is a boolean type
      return { [col]: { $type: "bool" } };

    case "isArray":
      // Matches if field is an array type
      return { [col]: { $type: "array" } };

    case "isObject":
      // Matches if field is an object type
      return { [col]: { $type: "object" } };

    default:
      // Unknown operator: fallback to equals with smart casting
      return { [col]: { $eq: smartCast(val) } };
  }
}

/**
 * Escapes special regex metacharacters to create a literal string pattern.
 * Converts user input into a safe regex pattern that matches the exact string.
 *
 * @param {string} str - String to escape for use in regex patterns
 * @returns {string} Escaped string safe for use in regex
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Bulk inserts multiple records into a table in batches.
 * Accepts both JSON array and CSV string formats.
 * Normalizes field names across records and handles batch insertion efficiently.
 *
 * Process:
 * 1. Parse input (JSON array or CSV string)
 * 2. Normalize all field names to lowercase
 * 3. Prepare rows with consistent field ordering
 * 4. Insert in batches (1000 records per batch) for performance
 * 5. Return total count of successfully inserted records
 *
 * Features:
 * - Skips system fields (_id, __v)
 * - Tolerates missing fields (fills with null)
 * - Maintains consistent column structure across all rows
 * - Batch processing prevents memory overflow
 * - Uses unordered inserts (stops on first error, continues with others)
 *
 * @param {Object} req - Express request with table name parameter
 *   - body: Array of objects OR CSV string to insert
 * @param {Object} res - Express response object
 * @returns {JSON} Success confirmation with count of inserted records
 */
export const bulkInsert = async (req, res) => {
  const { tableName } = req.params;

  try {
    let records = req.body;

    // Validate that records are provided
    if (!records || (Array.isArray(records) && records.length === 0)) {
      return res
        .status(400)
        .json({ success: false, error: "No records found in CSV/JSON" });
    }

    // Parse CSV string format if body is a string
    if (typeof records === "string") {
      const parsed = parse(records, {
        header: true, // Treat first row as column headers
        skipEmptyLines: true, // Ignore empty rows
        trim: true, // Remove whitespace from values
      });
      records = parsed.data;
      if (!records || records.length === 0) {
        return res
          .status(400)
          .json({ success: false, error: "No records found in CSV" });
      }
    }

    // Get MongoDB collection for this table
    const collection = mongoose.connection.collection(tableName);

    // Helper function to normalize field names
    const normalize = (str) => str.trim().toLowerCase();

    // Extract all field names from first record (excluding system fields)
    const rawFields = Object.keys(records[0]).filter(
      (k) => !["_id", "__v"].includes(k),
    );

    // Create mapping of normalized names to original field names
    const normalizedFieldsMap = {};
    rawFields.forEach((field) => {
      normalizedFieldsMap[normalize(field)] = field;
    });

    // Prepare rows by normalizing field names and handling missing/empty values
    const preparedRows = records.map((row) => {
      // Normalize all field names in this row
      const normalizedRow = {};
      Object.entries(row).forEach(([key, val]) => {
        // Convert empty strings and undefined to null
        normalizedRow[normalize(key)] =
          val !== undefined && val !== "" ? val : null;
      });

      // Map normalized fields back to original names, filling missing fields with null
      const rowData = {};
      Object.entries(normalizedFieldsMap).forEach(
        ([normalizedField, originalField]) => {
          rowData[originalField] = normalizedRow[normalizedField] ?? null;
        },
      );

      return rowData;
    });

    // Insert records in batches to manage memory and database load
    const BATCH_SIZE = 1000;
    let totalInserted = 0;
    for (let i = 0; i < preparedRows.length; i += BATCH_SIZE) {
      const batch = preparedRows.slice(i, i + BATCH_SIZE);
      // ordered: false allows insertion to continue despite individual failures
      const result = await collection.insertMany(batch, { ordered: false });
      totalInserted += result.insertedCount;
    }

    // Return success with total count
    return res.json({
      success: true,
      message: `${totalInserted} rows inserted successfully`,
    });
  } catch (err) {
    console.error("Bulk Insert Error:", err);
    return res
      .status(500)
      .json({ success: false, error: err.message || "Failed to insert rows" });
  }
};
