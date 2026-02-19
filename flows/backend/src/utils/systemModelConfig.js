// src/utils/systemModelConfig.js
import mongoose from "mongoose";

/**
 * Create a Mongoose model with "sys_" prefix for collection
 * @param {string} name - Model name
 * @param {mongoose.Schema} schema - Mongoose schema
 * @returns {mongoose.Model} - Mongoose model with prefixed collection
 */
export function createSystemModel(name, schema) {
  // Automatically pluralize and add sys_ prefix
  const collectionName = `sys_${name.toLowerCase()}s`;
  return mongoose.model(name, schema, collectionName);
}
