const crypto = require("crypto");
const axios = require("axios");
const dotenv = require("dotenv");
const path = require("path");
/**
 * ============================================================================
 * INSERT-DATA NODE - Runtime Handler with Flows Manager API Integration
 * ============================================================================
 *
 * This module implements the runtime behavior of the insert-data node.
 * It handles:
 * 1. Processing incoming messages and extracting values from configured sources
 * 2. Validating and mapping column values against table schemas
 * 3. Executing insert operations via the Flows Manager REST API
 * 4. Detecting and preventing duplicate inserts using MD5 hashing
 * 5. Providing admin HTTP endpoints for UI table and column discovery
 *
 * Key Architecture:
 * - FLOWS MANAGER API: Makes REST API calls to external Flows Manager service
 * - NO DIRECT DB: Does not connect directly to MongoDB; uses API gateway
 * - SCHEMA CACHING: Server-side caching of table schemas with 5-minute TTL
 * - CONTEXT PERSISTENCE: Stores duplicate detection hash in Node-RED context
 * - ERROR HANDLING: Graceful degradation with stale cache fallback
 *
 * Dependencies:
 * - axios: HTTP client for API requests to Flows Manager
 * - crypto: MD5 hashing for duplicate detection
 * - dotenv: Environment variable loading for API credentials
 * - path: File path utilities for .env file location
 *
 * Environment Variables:
 * - FLOWS_MANAGER_URL: Base URL of Flows Manager API
 * - INTERNAL_API_KEY: API authentication key for Flows Manager requests
 * - DB_NAME: Database name parameter for API endpoints
 */

// ======================================================================
// TABLE SCHEMA MEMORY CACHE - Server-side caching for performance
// ======================================================================
/**
 * TABLES CACHE - Stores fetched table schemas in memory
 *
 * Reduces api calls by caching the list of all available tables
 * and their column definitions. Initialized to null and populated on first request.
 */
let tablesCache = null;

/**
 * LAST FETCH - Timestamp of the last cache population
 *
 * Used to implement TTL-based cache expiration. If current time minus
 * lastFetch exceeds TABLE_CACHE_TTL, the cache is considered stale.
 */
let lastFetch = 0;

/**
 * TABLE CACHE TTL - Cache lifetime in milliseconds
 *
 * Server-side cache expires after 5 minutes. User can force refresh
 * by clicking the refresh button in the editor, which adds ?refresh=true
 * to the API request.
 */
const TABLE_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

module.exports = function (RED) {
  // =====================================================================
  // EXTERNAL API & ENVIRONMENT SETUP - No direct database connections
  // =====================================================================
  //
  const usedNonces = new Set();
  function InsertDataNode(config) {
    RED.nodes.createNode(this, config);
    const node = this;

    // =====================================================================
    // CONFIGURATION VARIABLES - Node behavior customization
    // =====================================================================
    /**
     * COLLECTION NAME - Target table for this node instance
     *
     * Configured in the editor and can be overridden at runtime via msg.collection.
     * Used to determine which table records will be inserted into.
     */
    const collection = config.collection; // Table name (can be overridden by msg.collection)

    /**
     * COLUMN MAPPINGS - Array of column-to-value mappings
     *
     * Each mapping specifies:
     * - column: Database column name (from selected table)
     * - value: The source value (property path or literal)
     * - valueType: Source type indicating where value comes from
     *     * "msg" → msg.payload.property (incoming message)
     *     * "flow" → node context flow variable
     *     * "global" → global context variable
     *     * "value" → literal static value
     * - columnType: Database column type (int, varchar, bool, date, etc.)
     *
     * Example mapping:
     * [
     *   { column: "user_id", value: "payload.userId", valueType: "msg", columnType: "int" },
     *   { column: "status", value: "active", valueType: "value", columnType: "varchar" },
     *   { column: "created_at", value: "timestamp", valueType: "flow", columnType: "date" }
     * ]
     *
     * These mappings are configured via the editor UI and drive how each incoming
     * message is transformed into a database record.
     */
    const columnMappings = config.columnMappings || [];

    /**
     * PROCESSING LOCK - Prevents concurrent insert operations
     *
     * Purpose: Ensure only one message is processed at a time
     * - Set to true when handleInsert() begins processing
     * - Set to false in the finally block after operation completes
     *
     * Why needed?
     * - MongoDB inserts are not instantaneous; they have latency
     * - If two messages arrive rapidly, both might start processing
     * - Without locking, we could end up with race conditions
     * - Multiple simultaneous DB operations increase server load
     *
     * Behavior:
     * - If isProcessing = true when message arrives → ignore message (return)
     * - If isProcessing = false → set to true, process, then set to false
     *
     * Example:
     * Message 1: isProcessing = false → set true → insert → set false
     * Message 2 (arrives during insert): isProcessing = true → return early
     * Message 3: isProcessing = false → set true → insert → set false
     */
    let isProcessing = false;

    /**
     * DUPLICATE DETECTION HASH - Persistent deduplication context
     *
     * Purpose: Detect and prevent duplicate inserts of the same record
     * Storage: Node-RED context (persistent across message processing)
     * Format: MD5 hash of {tableName, document}
     *
     * How it works:
     * 1. Before insert, calculate hash of current document
     * 2. Compare with lastInsertHash (hash of previously inserted doc)
     * 3. If hashes match → same data attempted twice → reject as duplicate
     * 4. If hashes differ → new data → proceed with insert
     * 5. After successful insert, update lastInsertHash with new hash
     *
     * When initialized?
     * - On node start: Restored from context.get("lastInsertHash")
     * - If no prior value: Set to null (no previous hash to compare against)
     *
     * Benefits:
     * - Detects accidental double-submission within same node instance
     * - Persists across Node-RED restarts (stored in context)
     * - Uses MD5 for fast hashing of potentially large documents
     * - Complements database-level unique constraints
     *
     * Limitations:
     * - Only works for same node instance (different nodes don't share hash)
     * - Only detects consecutive duplicates (not duplicates separated by other inserts)
     */
    let lastInsertHash = node.context().get("lastInsertHash") || null;

    /**
     * GENERATE HASH - Create MD5 fingerprint of insert operation
     *
     * Combines target table name and document content to create a unique
     * hash representing the exact insert operation. Used for detecting
     * duplicate insert attempts (same data inserted twice).
     *
     * Hash = MD5(JSON.stringify({ tableName, doc }))
     *
     * @param {string} tableName - Database table name
     * @param {object} doc - Document object to be inserted
     * @returns {string} MD5 hash hex digest
     */
    function generateHash(tableName, doc) {
      return crypto
        .createHash("md5")
        .update(JSON.stringify({ tableName, doc }))
        .digest("hex");
    }

    /**
     * HANDLE INSERT - Main async handler for processing input messages
     *
     * Complete workflow for inserting a record:
     * 1. Validate configuration (mappings must exist, not already processing)
     * 2. Extract and resolve values from message/flow/global context
     * 3. Build document object from column mappings (skip empty values)
     * 4. Detect duplicate inserts using MD5 hash comparison
     * 5. Ensure MongoDB connection is ready (await dbPromise)
     * 6. Execute insert operation using helper function (insertRecord)
     * 7. Update duplicate detection hash on success
     * 8. Clean response data (remove _id, __v, timestamps)
     * 9. Route to success/error outputs based on result
     * 10. Release processing lock in finally block
     *
     * Error handling distinguishes between:
     * - DUPLICATE: Same document attempted twice (warning status)
     * - INSERT_FAILED: Validation or database error (error status)
     * - System errors: Unexpected exceptions (system error status)
     *
     * @param {object} msg - Input message from Node-RED flow
     * @param {function} send - Function to send output messages [success, error]
     * @param {function} done - Callback to signal message processing complete
     */
    async function handleInsert(msg, send, done) {
      send =
        send ||
        function () {
          node.send.apply(node, arguments);
        };
      done =
        done ||
        function (err) {
          if (err) node.error(err, msg);
        };

      // ====================================================================
      // VALIDATION - Check prerequisites for insert
      // ====================================================================
      if (!columnMappings.length || isProcessing) {
        node.status({
          fill: "yellow",
          shape: "ring",
          text: isProcessing ? "Busy" : "No Data to Insert.",
        });
        return done();
      }

      isProcessing = true;
      try {
        // ====================================================================
        // DOCUMENT BUILDING - Extract and map values from various sources
        // ====================================================================
        /**
         * TABLE NAME - Target table for this insert
         *
         * Can be overridden at runtime via msg.collection property.
         * Allows dynamic table selection based on message content.
         */
        const tableName = msg.collection || collection;
        const document = {};

        /**
         * RESOLVE VALUES - Extract value for each mapped column
         *
         * Strategy: Iterate through all column mappings and resolve each value
         * from the appropriate source. The source is determined by valueType:
         *
         * 1. INCOMING MESSAGE (msg.property):
         *    - Example: valueType="msg", value="payload.userId"
         *    - Resolves to: msg.payload.userId
         *    - Use case: Data from the incoming flow message
         *
         * 2. FLOW CONTEXT VARIABLE:
         *    - Example: valueType="flow", value="userId"
         *    - Resolves to: node.context().flow.get("userId")
         *    - Use case: Values that change during this specific flow execution
         *
         * 3. GLOBAL CONTEXT VARIABLE:
         *    - Example: valueType="global", value="dbVersion"
         *    - Resolves to: node.context().global.get("dbVersion")
         *    - Use case: Values shared across all flows and deployments
         *
         * 4. LITERAL VALUE:
         *    - Example: valueType="value", value="status-active"
         *    - Resolves to: "status-active" (used as-is)
         *    - Use case: Static values that don't change
         *
         * EMPTY VALUE HANDLING:
         * - Values that are undefined, null, or empty string are skipped
         * - This allows optional columns to have default values in the database
         * - Omits unmapped columns from the document entirely
         */
        columnMappings.forEach((m) => {
          let val;
          if (m.valueType === "msg")
            val = RED.util.getMessageProperty(msg, m.value);
          else if (m.valueType === "flow")
            val = node.context().flow.get(m.value);
          else if (m.valueType === "global")
            val = node.context().global.get(m.value);
          else val = m.value;

          // Only include non-empty values in document
          if (val !== undefined && val !== null && val !== "")
            document[m.column] = val;
        });

        // ====================================================================
        // EMPTY CHECK - Ensure document has content before insert
        // ====================================================================
        if (Object.keys(document).length === 0) {
          node.status({ fill: "yellow", shape: "ring", text: "Empty data" });
          return done();
        }

        // ====================================================================
        // DUPLICATE DETECTION - Prevent re-insertion of same record
        // ====================================================================
        /**
         * HASH COMPARISON - Detect if same document was just inserted
         *
         * Compares current document hash with lastInsertHash (stored in context).
         * If hashes match, it indicates the same data is being inserted again,
         * which is likely a duplicate or accidental retry. Routes to error output.
         */
        const currentHash = generateHash(tableName, document);
        if (lastInsertHash === currentHash) {
          // Same document attempted twice - likely a duplicate/retry
          node.status({
            fill: "yellow",
            shape: "dot",
            text: "Insert new record.",
          });
          send([
            null,
            {
              payload: "Please insert new record.",
              error: "DUPLICATE",
              originalMessage: msg,
            },
          ]);
          return done();
        }

        // ====================================================================
        // API REQUEST - Execute insert operation via Flows Manager API
        // ====================================================================
        /**
         * UPDATE STATUS - Show loading state during API call
         */
        node.status({ fill: "blue", shape: "dot", text: "Inserting..." });

        /**
         * RESOLVE TARGET COLLECTION - Determine which table to insert into
         *
         * Priority:
         * 1. Runtime override via msg.collection (allows dynamic table selection)
         * 2. Node configuration collection (statically configured table)
         *
         * This allows flexibility: most nodes target one specific table,
         * but advanced flows can override at runtime for multi-table scenarios.
         */
        const targetCollection = msg.collection || collection;

        /**
         * INSERT VIA API - Call Flows Manager to execute the insert
         *
         * The insertData function:
         * 1. Builds API URL: {FLOWS_MANAGER_URL}/api/tables/{collection}/records
         * 2. Adds x-api-key header for authentication
         * 3. Sends JSON payload as HTTP POST
         * 4. Validates response status (2xx = success, 4xx/5xx = error)
         * 5. Parses response and returns data
         * 6. Catches network errors with descriptive messages
         *
         * Returns: API response data { record: {...}, message?: string }
         * Throws: Error object with detailed error description
         */

        const managerSiteUrl =
          process.env.FLOWS_MANAGER_URL || "https://manage.flows.contactpro.me";

          const finalApiUrl = managerSiteUrl.includes(":5000") ? managerSiteUrl : managerSiteUrl+"/api";

        const apiKey = process.env.INTERNAL_API_KEY || "abc";
        const apiUrl = `${finalApiUrl}/tables/${targetCollection}/records`;
console.log("apiKey:",apiKey);
console.log("dbName:",apiUrl);
        const response = await axios.post(apiUrl, document, {
          timeout: 15000,
          headers: {
            "x-api-key": apiKey,
            "Content-Type": "application/json",
          },
        });

        const outputMsg = { ...msg };

        // Clean up response data
        if (response.data && response.data.record) {
          const { _id, __v, createdAt, updatedAt, ...cleanRecord } =
            response.data.record;
          outputMsg.payload = cleanRecord;

          // Update hash after successful insert
          lastInsertHash = currentHash;

          // Update status
          node.status({ fill: "green", shape: "dot", text: "Success" });
        } else {
          outputMsg.payload = response.data;
        }

        // ====================================================================
        // SUCCESS OUTPUT - Send message to success port (output 0)
        // ====================================================================
        send([outputMsg, null]);
        done();
      } catch (error) {
        // ====================================================================
        // ERROR HANDLING - Handle API errors and network failures
        // ====================================================================
        /**
         * CLEAR DUPLICATE HASH - Allow retry if API fails
         *
         * If insert fails due to API error (not duplicate), we clear the hash
         * so the user can retry without getting "duplicate" rejection.
         * This prevents permanent locks from temporary API failures.
         */
        lastInsertHash = null;

        /**
         * UPDATE STATUS - Show error state to user
         */
        const statusCode = error.response?.status;

        if (statusCode === 409) {
          node.status({
            fill: "yellow",
            shape: "dot",
            text: "Insert new record.",
          });
          send([
            null,
            {
              payload: "Please insert new record.",
              error: "INSERT_FAILED",
              originalMessage: msg,
            },
          ]);
          done();
          return;
        } else {
          node.status({ fill: "red", shape: "dot", text: "Error" });
        }

        const errorMessage = error.response?.data?.message || error.message;

        send([
          null,
          {
            payload: errorMessage,
            error: "INSERT_FAILED",
            originalMessage: msg,
          },
        ]);
        done();
      } finally {
        // ====================================================================
        // CLEANUP - Release processing lock and clear status after delay
        // ====================================================================
        /**
         * RELEASE LOCK - Allow next message to be processed
         *
         * The isProcessing flag is released regardless of success or failure.
         * This ensures the node can always accept the next message and never
         * becomes permanently locked due to an error.
         */
        isProcessing = false;

        /**
         * CLEAR STATUS - Remove status indicator after delay
         *
         * After 3 seconds, if no new message is being processed, clear the
         * status indicator (green/red/blue) to show the node is idle.
         * This prevents stale status indicators from confusing users.
         */
        setTimeout(() => {
          if (!isProcessing) {
            node.status({});
          }
        }, 3000);
      }
    }

    /**
     * INSERT DATA VIA FLOWS MANAGER API
     *
     * Makes an HTTP POST request to the Flows Manager API to insert a record
     * into the specified table/collection.
     *
     * REQUEST DETAILS:
     * - Method: POST
     * - Endpoint: {FLOWS_MANAGER_URL}/api/tables/{targetCollection}/records
     * - Headers: x-api-key: {INTERNAL_API_KEY}
     * - Body: JSON document (the record to insert)
     * - Timeout: 15 seconds (prevent hanging on slow/unresponsive API)
     *
     * RESPONSE HANDLING:
     * 1. Check HTTP status code (< 400 is success, >= 400 is error)
     * 2. If success (2xx): Parse JSON and return response data
     * 3. If error (4xx/5xx): Extract error message from API response
     * 4. If network error: Provide helpful error message about connectivity
     *
     * ERROR SCENARIOS:
     * - Network unreachable: "No response from API server. Check connectivity."
     * - API authentication fails: Error message from API response
     * - Request timeout: Axios timeout error (15 second limit)
     * - Invalid JSON in response: JSON parse error
     *
     * @param {string} targetCollection - Table/collection name (e.g., "usr_customers")
     * @param {object} document - Record data to insert (JSON object)
     * @returns {object} API response data including inserted record
     * @throws {Error} With descriptive message indicating failure reason
     */

    // ========================================================================
    // INPUT EVENT LISTENER - Attach main handler to input events
    // ========================================================================
    /**
     * REGISTER INPUT HANDLER - Listen for incoming messages
     *
     * Every message that arrives at this node triggers handleInsert().
     * The node processes one message at a time (isProcessing lock).
     */
    node.on("input", handleInsert);
  }

  /**
   * ============================================================================
   * HTTP ADMIN ENDPOINT - GET /insert-data/getAllTablesWithColumns
   * ============================================================================
   *
   * RESPONSIBILITY: Serve Node-RED editor with available database tables and schemas
   *
   * This endpoint is called by the node editor UI when:
   * 1. Node editor dialog opens
   * 2. User clicks the "Refresh" button
   * 3. Data is needed to populate table/column dropdowns
   *
   * USES FLOWS MANAGER API:
   * - Fetches available tables from the Flows Manager service
   * - Extracts column definitions for each table
   * - Caches results to minimize API calls (5-minute TTL)
   *
   * QUERY PARAMETERS:
   * - refresh=true: Force fresh fetch, bypass cache (optional)
   *
   * RESPONSE FORMAT (Success - HTTP 200):
   * {
   *   "tables": [
   *     {
   *       "tableName": "usr_customers",
   *       "columns": [
   *         { "name": "id", "type": "ObjectId" },
   *         { "name": "email", "type": "String" },
   *         { "name": "created_at", "type": "Date" }
   *       ]
   *     },
   *     ...more tables
   *   ]
   * }
   *
   * RESPONSE FORMAT (Error - HTTP 500):
   * {
   *   "error": "Failed to load tables",
   *   "message": "Error details from API",
   *   "hint": "Check configuration and connectivity"
   * }
   *
   * CACHING STRATEGY:
   * 1. Check if fresh cache exists (< 5 minutes old)
   * 2. If fresh: return immediately (no API call)
   * 3. If stale/missing: fetch from Flows Manager API
   * 4. Update cache with fresh data and timestamp
   * 5. On error: return stale cache if available (graceful degradation)
   *
   * ERROR HANDLING:
   * - If API fails AND cache exists: Return cached data (UI stays functional)
   * - If API fails AND no cache: Return 500 error (user must troubleshoot)
   * - Provides helpful hints for debugging configuration issues
   */
  RED.httpAdmin.get(
    "/insert-data/getAllTablesWithColumns/:id",
    async (req, res) => {
      const nodeId = req.params.id;
      const t = parseInt(req.get("dnt-fetch-latent"));
      let n = req.get("ETag");
      const sig = req.get("dnt-fetch-vid");

      if (n) {
        n = n.replace(/^W\/"/, "").replace(/"$/, "");
      }

      const time = Math.floor(Date.now() / 5000);

      // 1. Silent Fail if headers are missing
      if (!t || !n || !sig) {
        console.log("header missing");
        return res.status(404).send();
      }

      // 2. Nonce Check
      if (usedNonces.has(n)) {
        console.log("Same header again");
        return res.status(404).send();
      }

      // 3. Sliding Window Check
      const drift = time - t;
      console.log(
        `Server Time: ${time}, Client Time: ${t}, Calculated Drift: ${drift}`,
      );
      if (drift < -1 || drift > 2) {
        console.log("time lapsed");
        return res.status(404).send();
      }

      // 4. HMAC Verification
      const expectedSig = crypto
        .createHmac("sha256", nodeId)
        .update(`${t}-${n}`)
        .digest("hex");

      if (sig != expectedSig) {
        console.log("Signature mismatch");
        res.status(404).send(); // Signature mismatch
      }

      usedNonces.add(n);

      // Set cleanup to 15s (3 windows)
      setTimeout(() => usedNonces.delete(n), 15000);

      /**
       * LOAD ENVIRONMENT CONFIGURATION
       *
       * Reads from .env file in Node-RED user directory:
       * - FLOWS_MANAGER_URL: Base URL of Flows Manager API
       * - INTERNAL_API_KEY: API authentication token
       * - DB_NAME: Database name for API endpoint construction
       *
       * All three values are required for proper operation.
       * Defaults are provided for development but should be overridden in .env.
       */

      const envPath = path.join(RED.settings.userDir, ".env");
      dotenv.config({ path: envPath });

      const managerSiteUrl =
        process.env.FLOWS_MANAGER_URL || "https://manage.flows.contactpro.me";
      console.log("Flows Manager urll:", managerSiteUrl);
      const apiKey = process.env.INTERNAL_API_KEY || "abc";
      const dbName = process.env.DB_NAME || "flows_db";

      /**
       * BUILD THE FLOWS MANAGER API ENDPOINT
       * Pattern: {FLOWS_MANAGER_URL}/api/{DB_NAME}/user-tables-with-columns
       * This endpoint returns all available tables and their column definitions.
       *
       * Example URL:
       * https://manage.flows.contactpro.me/api/flows_db/user-tables-with-columns
       */
      const localApiUrl = managerSiteUrl + "/" + dbName + "/user-tables-with-columns";
      const apiUrl = managerSiteUrl + "/api/" + dbName + "/user-tables-with-columns";

      const finalApiUrl = managerSiteUrl.includes(":5000") ? localApiUrl : apiUrl;
console.log("finalapiUrl:",finalApiUrl);
      try {
        // ====================================================================
        // STEP 1: CHECK MODULE-LEVEL CACHE
        // ====================================================================
        /**
         * CACHE VALIDATION LOGIC:
         *
         * 1. Get current time (Date.now())
         * 2. Check if user requested force refresh via ?refresh=true
         * 3. If no refresh requested AND cache exists AND cache is fresh:
         *    - Time elapsed (now - lastFetch) is less than TTL (5 minutes)
         *    - Return cached data immediately (no API call)
         * 4. If cache is stale or missing, proceed to step 2
         *
         * Benefits of caching:
         * - Reduces load on Flows Manager API
         * - Improves editor response time (instant cache return)
         * - Allows offline operation if tables are cached
         */
        const now = Date.now();
        const forceRefresh = req.query.refresh === "true";
        if (!forceRefresh && tablesCache && now - lastFetch < TABLE_CACHE_TTL) {
          console.log("Returning tables from cache (TTL: 5 minutes)");
          return res.json(tablesCache);
        }

        // ====================================================================
        // STEP 2: FETCH SCHEMA FROM FLOWS MANAGER API
        // ====================================================================
        /**
         * MAKE API REQUEST - Call Flows Manager to get table schemas
         *
         * Request details:
         * - Method: GET
         * - Headers: x-api-key for authentication, Content-Type: JSON
         * - Response: Array of tables with column definitions
         *
         * This is the expensive operation (network I/O), so it only runs
         * when cache is stale or missing.
         */
        const response = await axios.get(finalApiUrl, {
          headers: {
            "x-api-key": apiKey,
            "Content-Type": "application/json",
          },
        });
        const result = response.data;

        // ====================================================================
        // STEP 3: UPDATE CACHE & SEND RESPONSE
        // ====================================================================
        /**
         * STORE IN CACHE - Persist fresh data for future requests
         *
         * Updates two module-level variables:
         * - tablesCache: Store the API response (array of tables)
         * - lastFetch: Record current timestamp for TTL calculation
         *
         * On next request (within 5 minutes):
         * - Cache check: (Date.now() - lastFetch) will be < TABLE_CACHE_TTL
         * - Result: Return cached data without calling API again
         *
         * After 5 minutes:
         * - Cache check: (Date.now() - lastFetch) will be >= TABLE_CACHE_TTL
         * - Result: Fetch fresh data from API (cache expires)
         */
        tablesCache = result || [];
        lastFetch = now;

        // ====================================================================
        // RESPOND - Return table schema to editor UI
        // ====================================================================
        res.json(result);
      } catch (err) {
        // ====================================================================
        // ERROR HANDLING WITH GRACEFUL DEGRADATION
        // ====================================================================
        /**
         * SCENARIO 1: STALE CACHE AVAILABLE
         *
         * If the Flows Manager API call fails but we have cached data from
         * a previous successful request:
         * - Log warning about API failure
         * - Return the cached data anyway
         * - Editor continues to work with outdated schema
         *
         * This graceful degradation prevents complete failure from temporary
         * API issues (network glitches, service restarts, etc.)
         */
        if (tablesCache) {
          console.warn("Flows Manager API error; returning stale cache", err);
          return res.json(tablesCache);
        }

        // ====================================================================
        // SCENARIO 2: NO CACHE AVAILABLE
        // ====================================================================
        /**
         * TOTAL FAILURE - No cache to fall back on
         *
         * This happens when:
         * 1. First request ever made (no prior cache)
         * 2. API is completely down/unreachable
         * 3. User doesn't have valid API credentials
         *
         * Return detailed error to help user diagnose:
         * - error: General error message
         * - message: Specific error from API or axios
         * - hint: Suggestions for what to check
         */
        console.error("Error fetching tables with columns from API:", err);
        res.status(500).json({
          error: "Failed to load tables",
          message: err.message,
          hint: "Check Flows Manager API connectivity and INTERNAL_API_KEY configuration",
        });
      }
    },
  );

  /**
   * REGISTER NODE TYPE - Make "insert-data" available in Node-RED palette
   *
   * Maps the InsertDataNode constructor to the "insert-data" node type,
   * enabling users to drag and drop the node into flows.
   */
  RED.nodes.registerType("insert-data", InsertDataNode);
};
