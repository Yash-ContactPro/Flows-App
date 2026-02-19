/**
 * Retrieve Data - Node-RED Runtime Node
 *
 *  - Executes database queries against user collections using a protected query API.
 *  - Implements caching (MD5 hash-based) to avoid redundant API calls when
 *    configuration hasn't changed.
 *  - Resolves filter values from msg, flow context, global context, or literals.
 *  - Handles both success (output 1) and error (output 2) cases.
 *  - Provides HTTP endpoints for the editor to fetch collections and schema.
 */

const axios = require("axios");
const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");

/**
 * ============================================================
 * MODULE-LEVEL CACHE FOR TABLE SCHEMA
 * ============================================================
 * Caches the list of available tables and their column definitions
 * to reduce repeated database queries during editor operations.
 * This cache is shared across all node instances.
 */
let tablesCache = null;
let lastFetch = 0;

/**
 * Time-To-Live for the table schema cache (in milliseconds)
 * After this period expires, a fresh fetch from the database is required.
 * Set to 5 minutes to balance freshness with performance.
 */
const TABLE_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
/**
 * ============================================================
 * NODE-RED MODULE EXPORT
 * ============================================================
 * Exports a function that registers the retrieve-data node with Node-RED.
 * Handles node creation, configuration, runtime message processing,
 * and HTTP API endpoints for editor interactions.
 */
module.exports = function (RED) {
  const usedNonces = new Set();
  /**
   * ============================================================
   * RetrieveDataNode Constructor
   * ============================================================
   * Initializes a new instance of the retrieve-data node.
   * Handles database connection setup, caching, and event listeners.
   * Each node instance gets its own MongoDB connection.
   */
  function RetrieveDataNode(config) {
    // Register this node with Node-RED's internal system
    RED.nodes.createNode(this, config);
    const node = this;

    /**
     * ============================================================
     * PER-NODE INSTANCE CACHE
     * ============================================================
     * Stores the last query result and configuration hash.
     * Used to detect when query configuration has changed and
     * bypass redundant API calls if the query is identical.
     */
    node.cache = {
      configHash: null, // MD5 hash of current config (filters, projection, sort, limit)
      result: null, // Cached query result data array
      timestamp: null, // ISO timestamp of when cache was populated
    };

    /**
     * ============================================================
     * CACHE KEY GENERATION - generateConfigHash()
     * ============================================================
     * Creates an MD5 hash of the entire query configuration.
     * Used to detect when query parameters have changed,
     * allowing smart cache invalidation without comparing all fields.
     *
     * @param {string} targetCollection - Name of the MongoDB collection to query
     * @param {number} targetLimit - Maximum number of documents to fetch
     * @param {Object} queryObject - Query configuration with filters, projection, sort
     * @returns {string} MD5 hash of the configuration
     */
    function generateConfigHash(targetCollection, targetLimit, queryObject) {
      // Serialize all query-relevant config parameters into a JSON string
      // Order and content must be deterministic for consistent hash generation
      const configString = JSON.stringify({
        collection: targetCollection,
        limit: targetLimit,
        filters: queryObject.filters, // Filter conditions: [{column, operator, value, valueType}]
        projection: queryObject.projection, // Selected fields to return in results
        sort: queryObject.sort, // Sort order: {fieldName: 1 or -1}
      });

      // Generate and return the MD5 hash for fast comparison
      return crypto.createHash("md5").update(configString).digest("hex");
    }

    /**
     * ============================================================
     * CACHE INVALIDATION - clearCache()
     * ============================================================
     * Resets all cached data and clears the node status display.
     * Called when node is removed, redeployed, or on explicit request.
     * Ensures fresh data is fetched on the next message.
     */
    function clearCache() {
      node.cache = {
        configHash: null, // Clear the hash so cache won't match next query
        result: null, // Clear the stored data
        timestamp: null, // Clear the timestamp
      };
      node.status({}); // Remove any status indicator from the node
    }

    /**
     * ============================================================
     * DYNAMIC VALUE RESOLUTION - resolveValue()
     * ============================================================
     * Resolves filter values from various runtime sources.
     * Supports four value types:
     *   - 'msg': Property from the incoming message object
     *   - 'flow': Variable stored in flow-scoped context
     *   - 'global': Variable stored in global-scoped context
     *   - 'value': Literal string/number from configuration
     *
     * @param {string} valueType - Source type ('msg', 'flow', 'global', 'value')
     * @param {*} value - The value identifier or literal value
     * @param {Object} msg - The incoming message object
     * @param {Object} node - The Node-RED node context for context access
     * @returns {*} Resolved value from the specified source
     */
    function resolveValue(valueType, value, msg, node) {
      switch (valueType) {
        case "msg":
          // Extract nested property from message (supports dot notation like "payload.user.name")
          return RED.util.getMessageProperty(msg, value);
        case "flow":
          // Get variable from flow context (accessible within the same flow)
          return node.context().flow.get(value);
        case "global":
          // Get variable from global context (accessible across all flows)
          return node.context().global.get(value);
        case "value":
        default:
          // Return literal value as-is (no resolution needed)
          return value;
      }
    }

    /**
     * ============================================================
     * MAIN MESSAGE HANDLER - handleRequest()
     * ============================================================
     * Core async function that processes incoming Node-RED messages.
     * Implements the complete workflow:
     *   1. Validate configuration
     *   2. Build query object with resolved filter values
     *   3. Check cache for matching configuration
     *   4. Return cached result if available
     *   5. Fetch fresh data from api if cache miss
     *   6. Format and send output to success/error ports
     *
     * @param {Object} msg - Incoming Node-RED message
     * @param {Function} send - Callback to send output messages
     * @param {Function} done - Callback to signal message processing complete
     */
    async function handleRequest(msg, send, done) {
      /**
       * Ensure send/done callbacks are available.
       * Node-RED provides them in newer versions; fallback for older versions.
       */
      send =
        send ||
        function () {
          node.send.apply(node, arguments);
        };

      done =
        done ||
        function (err) {
          if (err) {
            node.error(err, msg);
          }
        };

      // Set node status to indicate processing has started
      node.status({ fill: "blue", shape: "dot", text: "Processing..." });

      /**
       * Resolve runtime parameters:
       * Priority: incoming message > saved node configuration
       * This allows dynamic override of collection and limit per message.
       */
      const targetCollection = (msg && msg.collection) || config.collection;
      const targetLimit = (msg && msg.limit) || config.limit;

      /**
       * VALIDATION: Ensure a collection/table is specified.
       * This is a required field; cannot proceed without it.
       */
      if (!targetCollection) {
        node.status({ fill: "red", shape: "ring", text: "No table selected." });
        // Send error through port 2 (error output)
        send([null, { payload: "Missing table name", error: "CONFIG_ERROR" }]);
        done();
        return;
      }

      /**
       * BUILD QUERY CONFIGURATION
       * Assemble all query parameters from node config,
       * resolving dynamic filter values from runtime sources.
       */
      const queryObject = {
        // Map filter configurations and resolve values from their sources
        filters: (config.filters || []).map((filter) => ({
          ...filter,
          // Dynamically resolve filter value from msg, flow, global, or literal
          value: resolveValue(
            filter.valueType || "value",
            filter.value,
            msg,
            node,
          ),
        })),
        // Field selection/projection (empty array = return all fields)
        projection: config.selectFields || [],
        // Sort specification: {fieldName: 1 for ascending, -1 for descending}
        sort: config.sortField
          ? { [config.sortField]: config.sortOrder === "asc" ? 1 : -1 }
          : {},
        // Maximum number of documents to fetch (default 100)
        limit: parseInt(targetLimit) || 100,
      };

      /**
       * CACHE CHECK: Generate hash of current query configuration.
       * This hash is used to quickly determine if the query is identical
       * to the previous execution.
       */
      const currentConfigHash = generateConfigHash(
        targetCollection,
        targetLimit,
        queryObject,
      );

      /**
       * ============================================================
       * CACHE HIT PATH
       * ============================================================
       * If configuration hasn't changed, return the cached result.
       * This avoids redundant api  queries for identical requests.
       */
      if (
        node.cache.configHash === currentConfigHash &&
        node.cache.result !== null
      ) {
        node.log("Configuration unchanged - returning cached result");

        // Retrieve the cached data
        const cachedData = node.cache.result;
        const prevOutput = { ...msg };

        // Format output message: payload contains data, previous_payload contains incoming message
        const outMsg = {
          payload: cachedData.length > 0 ? cachedData : "No Records Found",
          previous_payload: prevOutput,
        };

        // Update node status icon to show cached result
        // Yellow indicator distinguishes cached results from fresh data (green)
        if (cachedData.length === 0) {
          node.status({
            fill: "yellow",
            shape: "ring",
            text: `Cached: No Record Found.`,
          });
        } else {
          node.status({
            fill: "yellow",
            shape: "ring",
            text: `Cached: ${cachedData.length} docs.`,
          });
        }

        /**
         * Send the cached result.
         * Port 1 (index 0): Data output
         * Port 2 (index 1): Error output (null in this case)
         */
        try {
          send([outMsg, null]);
          node.log(
            `Successfully sent ${cachedData.length} cached documents (isEmpty: ${cachedData.length === 0})`,
          );
          done();
        } catch (err) {
          node.error("Error sending cached output: " + err.message);
          node.status({
            fill: "red",
            shape: "dot",
            text: `Error: Send failed`,
          });
          done(err);
        }
        return;
      }

      /**
       * ============================================================
       * CACHE MISS PATH: FETCH FRESH DATA VIA EXTERNAL API
       * ============================================================
       * Configuration has changed or no prior result is cached.
       * Query the external Flows Manager API instead of direct api call.
       * This architecture provides:
       *   - Better security (centralized API authentication)
       *   - Centralized data handling and validation
       *   - Audit logging and monitoring capabilities
       *   - Scalability across multiple Node-RED instances
       */
      node.log("Configuration changed or no cache - fetching from API");
      node.status({ fill: "blue", shape: "dot", text: "Querying API..." });

      try {
        /**
         * LOAD API CONFIGURATION FROM ENVIRONMENT VARIABLES
         * These values are configured in the Node-RED .env file
         * and control how this node communicates with the Flows Manager.
         *
         * Variables:
         *   - FLOWS_MANAGER_URL: Base URL of the Flows Manager API server
         *   - INTERNAL_API_KEY: Authentication key for API requests
         *   - DB_NAME: Workspace/database identifier
         */
        const managerSiteUrl =
          process.env.FLOWS_MANAGER_URL || "https://manage.flows.contactpro.me";

          const finalApiUrl = managerSiteUrl.includes(":5000") ? managerSiteUrl : managerSiteUrl+"/api";

        const apikey = process.env.INTERNAL_API_KEY || "abc";
        const dbName = process.env.DB_NAME || "flows_db";

        /**
         * BUILD API ENDPOINT URL
         * Pattern: {managerSiteUrl}/api/{dbName}/user-collections/{collectionName}
         * Example: https://api.example.com/api/flows_db/user-collections/usr_customers
         */
        const apiUrl = `${finalApiUrl}/${dbName}/user-collections/${targetCollection}`;

        /**
         * SEND QUERY TO FLOWS MANAGER API
         * HTTP Method: POST
         * Request Body: queryObject containing:
         *   - filters: Array of filter conditions with resolved values
         *   - projection: Array of field names to return (empty = all fields)
         *   - sort: Sort specification {fieldName: 1 or -1}
         *   - limit: Maximum records to return
         *
         * Timeout: 10 seconds to prevent indefinite waits
         * Authentication: x-api-key header for API authentication
         */
        const response = await axios.post(apiUrl, queryObject, {
          timeout: 10000,
          headers: {
            "x-api-key": apikey,
            "Content-Type": "application/json",
          },
        });

        /**
         * PROCESS API RESPONSE
         * Extract documents from API response and remove internal MongoDB fields.
         * Fields removed:
         *   - _id: MongoDB document ID
         *   - __v: Version number for optimistic locking
         * Keep all user-visible data fields for downstream processing.
         */
        const responseData =
          response.data && Array.isArray(response.data.data)
            ? response.data.data.map(({ _id, __v, ...rest }) => rest)
            : [];

        /**
         * CACHE THE FRESH RESULT
         * Store the API response with metadata for cache hit detection.
         * On the next identical query, this cached version is returned
         * to avoid redundant API calls.
         *
         * Stored data:
         *   - configHash: MD5 hash of query configuration for change detection
         *   - result: Array of documents returned by API
         *   - timestamp: ISO timestamp when data was fetched
         */
        node.cache.configHash = currentConfigHash;
        node.cache.result = responseData;
        node.cache.timestamp = new Date().toISOString();

        const prevOutput = { ...msg };

        /**
         * FORMAT OUTPUT MESSAGE FOR DOWNSTREAM NODES
         * The message sent to the next node in the flow:
         *   - payload: Array of documents (or "No Records Found" if empty)
         *   - previous_payload: Original incoming message for audit trail
         */
        const outMsg = {
          payload: responseData.length > 0 ? responseData : "No Records Found",
          previous_payload: prevOutput,
        };

        /**
         * SEND SUCCESSFUL QUERY RESULT TO OUTPUT PORT 1
         * Output 1 (index 0): Query results (data output)
         * Output 2 (index 1): null (no error)
         * Also update node status to indicate successful completion.
         */
        try {
          send([outMsg, null]);
          node.log(
            `Successfully sent ${responseData.length} documents (isEmpty: ${responseData.length === 0})`,
          );

          /**
           * UPDATE NODE STATUS INDICATOR
           * Green icon shows successful query execution.
           * Status text displays record count or "No Records Found" message.
           * Helps users quickly identify node state in the editor.
           */
          if (responseData.length === 0) {
            node.status({
              fill: "green",
              shape: "ring",
              text: `No Records Found`,
            });
          } else {
            node.status({
              fill: "green",
              shape: "dot",
              text: `Retrieved ${responseData.length} records.`,
            });
          }

          done();
        } catch (err) {
          node.error("Error sending API output: " + err.message);
          node.status({
            fill: "red",
            shape: "dot",
            text: `Error: Send failed`,
          });
          done(err);
        }
      } catch (error) {
        /**
         * HANDLE API QUERY ERRORS
         * Captures errors from:
         *   - Network timeouts (10-second limit exceeded)
         *   - Invalid authentication (API key rejected)
         *   - Collection not found (404 error)
         *   - Malformed query structure (400 error)
         *   - Server errors (5xx from Flows Manager)
         *   - Connection refused/API unavailable
         */
        const statusCode = error.response ? error.response.status : 500;
        const errorMessage = error.response
          ? error.response.data
          : error.message;

        /**
         * UPDATE NODE STATUS TO SHOW ERROR STATE
         * Red indicator with HTTP status code helps users identify:
         *   - 400: Invalid query structure
         *   - 401: Authentication failed
         *   - 403: Access denied
         *   - 404: Collection not found
         *   - 500: Server error
         *   - 504: Timeout
         */
        node.status({
          fill: "red",
          shape: "dot",
          text: `Error: ${statusCode}`,
        });

        node.error(`API Error: ${JSON.stringify(errorMessage)}`, msg);

        /**
         * SEND ERROR DETAILS TO OUTPUT PORT 2
         * Error information for downstream error handling nodes:
         *   - payload: Error details from API response
         *   - error: Error type identifier for machine processing
         *   - statusCode: HTTP status for categorization
         *   - collection: Collection name that failed (for debugging)
         */
        try {
          send([
            null,
            {
              payload: errorMessage,
              error: "API_FETCH_ERROR",
              statusCode: statusCode,
              collection: targetCollection,
            },
          ]);
          node.log("Error message sent to output 2");
        } catch (sendErr) {
          node.error("Error sending error output: " + sendErr.message);
        }

        done(error);
      }
    }

    /**
     * ============================================================
     * INPUT MESSAGE LISTENER
     * ============================================================
     * Triggered whenever a message arrives at the node's input.
     * Routes to the main handleRequest function with error protection.
     */
    node.on("input", function (msg, send, done) {
      try {
        // Route to the main async handler
        handleRequest(msg, send, done);
      } catch (err) {
        // Catch any synchronous errors in handleRequest setup
        node.error("Unexpected error in handleRequest: " + err.message, msg);
        node.status({
          fill: "red",
          shape: "dot",
          text: "Critical error",
        });
        if (done) {
          done(err);
        }
      }
    });

    /**
     * ============================================================
     * NODE CLOSE CLEANUP HANDLER
     * ============================================================
     * Triggered when node is removed or flow is redeployed.
     * Clears cached data to prevent stale results after redeploy.
     */
    node.on("close", function (removed, done) {
      try {
        clearCache();
        node.log("Cache cleared on close");
      } catch (err) {
        node.error("Error clearing cache: " + err.message);
      } finally {
        if (done) {
          done();
        }
      }
    });
  }

  /**
   * ============================================================
   * HTTP API ENDPOINT: GET /retrieve-data/getAllTablesWithColumns
   * ============================================================
   * Serves the Node-RED editor with available database tables and their schemas
   * from the Flows Manager API. Used to populate:
   *   - Collection/table dropdown selector
   *   - Field checkboxes for column selection
   *   - Sort field dropdown
   *   - Filter column dropdown options
   *
   * Query Parameters:
   *   - refresh=true: Force fetch fresh data (bypass 5-minute cache)
   *
   * Response Format:
   *   {
   *     tables: [
   *       {
   *         tableName: "usr_customers",
   *         columns: [
   *           { name: "email", type: "String" },
   *           { name: "age", type: "Number" },
   *           ...
   *         ]
   *       },
   *       ...
   *     ]
   *   }
   *
   * Caching Strategy:
   *   - 5-minute TTL to reduce Flows Manager API load
   *   - Stale cache returned on API failure (graceful degradation)
   *   - ?refresh=true bypasses cache for immediate updates
   *
   * Error Handling:
   *   - If API fails and cache exists: Return stale cache (UI remains functional)
   *   - If API fails and no cache: Return 500 error (user must fix configuration)
   */
  RED.httpAdmin.get(
    "/retrieve-data/getAllTablesWithColumns/:id",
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
       * Gets the Flows Manager endpoint and API authentication from .env file.
       * These values must be configured before this endpoint can function.
       */
      const envPath = path.join(RED.settings.userDir, ".env");
      dotenv.config({ path: envPath });

      const managerSiteUrl =
        process.env.FLOWS_MANAGER_URL || "https://manage.flows.contactpro.me";
      const finalApiUrl = managerSiteUrl.includes(":5000") ? managerSiteUrl : managerSiteUrl+"/api";  
      const apiKey = process.env.INTERNAL_API_KEY || "abc";
      const dbName = process.env.DB_NAME || "flows_db";

      /**
       * BUILD THE FLOWS MANAGER API ENDPOINT
       * URL Pattern: {managerSiteUrl}/api/{dbName}/user-tables-with-columns
       * This endpoint returns all available tables and their column definitions.
       */
      const apiUrl =
        finalApiUrl + "/" + dbName + "/user-tables-with-columns";

      try {
        /**
         * ============================================================
         * STEP 1: CHECK MODULE-LEVEL CACHE
         * ============================================================
         * If cache exists and is fresh (< 5-minute TTL),
         * return it immediately without calling the API.
         * This reduces load on the Flows Manager and improves editor response time.
         *
         * User can bypass cache by passing ?refresh=true query parameter,
         * which forces a fresh fetch from the API.
         */
        const now = Date.now();
        const forceRefresh = req.query.refresh === "true";
        if (!forceRefresh && tablesCache && now - lastFetch < TABLE_CACHE_TTL) {
          console.log("Returning tables from cache (TTL: 5 minutes)");
          return res.json(tablesCache);
        }

        /**
         * ============================================================
         * STEP 2: FETCH SCHEMA FROM FLOWS MANAGER API
         * ============================================================
         * Call the external Flows Manager API to retrieve current table schemas.
         * This includes:
         *   - List of all user-accessible collections
         *   - Column names and types for each collection
         *   - Field metadata needed for dropdowns and projections
         */
        const response = await axios.get(apiUrl, {
          headers: {
            "x-api-key": apiKey,
            "Content-Type": "application/json",
          },
        });
        const result = response.data;

        /**
         * ============================================================
         * STEP 3: UPDATE CACHE & SEND RESPONSE
         * ============================================================
         * Store the fresh API response in module-level cache with timestamp.
         * On the next request, this cached version will be returned
         * unless it exceeds the 5-minute TTL or user requests a refresh.
         *
         * This cache is shared across all editor instances for efficiency.
         */
        tablesCache = result || [];
        lastFetch = now;

        // Return the table list to the editor UI
        res.json(result);
      } catch (err) {
        /**
         * ============================================================
         * ERROR HANDLING WITH GRACEFUL DEGRADATION
         * ============================================================
         * If the Flows Manager API call fails (network error, auth issue, timeout):
         *
         * SCENARIO 1: STALE CACHE AVAILABLE
         *   - Return the last known good table schema
         *   - Editor UI remains functional with old data
         *   - User can continue working with outdated schema
         *   - Provides resilience to temporary API outages
         *
         * SCENARIO 2: NO CACHE AVAILABLE (First request or cache cleared)
         *   - Return 500 error with diagnostic information
         *   - Editor cannot function without schema
         *   - User sees error and knows to check configuration
         *   - Error message helps debug API connectivity issues
         */
        if (tablesCache) {
          console.warn("Flows Manager API error; returning stale cache", err);
          return res.json(tablesCache);
        }

        // No cache available and API failed - return error to client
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
   * Register the node type with Node-RED's type registry.
   * Makes the retrieve-data node available in the editor palette.
   */
  RED.nodes.registerType("retrieve-data", RetrieveDataNode);
};
