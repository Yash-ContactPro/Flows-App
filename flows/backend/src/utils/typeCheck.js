import mongoose from "mongoose";

const typeMap = {
  uuid: String,      // change from Number to String for UUID
  text: String,
  numeric: Number,
  boolean: Boolean,
  timestamp: Date,
  json: Object,
};

/**
 * Build a dynamic Mongoose schema from column definitions
 * @param {Array} columns - Array of columns with {name, type, required}
 * @returns {mongoose.Schema}
 */
export const buildMongooseSchema = (columns) => {
  const schemaDef = {};

  columns.forEach((col) => {
    schemaDef[col.name] = {
      type: typeMap[col.type] || String,
      required: !!col.required,
    };
  });

  return new mongoose.Schema(schemaDef, {
    strict: false, // ✅ allow extra fields dynamically
    timestamps: true, // optional: adds createdAt/updatedAt
  });
};
