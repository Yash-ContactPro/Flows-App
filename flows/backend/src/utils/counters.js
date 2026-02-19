import mongoose from "mongoose";

/**
 * Get next numeric ID for a table based on existing records
 */
// export const getNextId = async (tableName) => {
//   const db = mongoose.connection.db;

//   // Find the highest current ID in the table
//   const maxRecord = await db
//     .collection(tableName)
//     .find({}, { projection: { id: 1 } })
//     .sort({ id: -1 })
//     .limit(1)
//     .toArray();

//   // If no records exist, start at 1
//   const nextId = maxRecord.length === 0 ? 1 : maxRecord[0].id + 1;

//   return nextId;
// };



export const getNextId = async (tableName) => {
  const db = mongoose.connection.db;

  const maxRecord = await db
    .collection(tableName)
    .find({ id: { $type: "number" } })
    .sort({ id: -1 })
    .limit(1)
    .toArray();

  if (!maxRecord.length || typeof maxRecord[0].id !== "number") {
    return 1;
  }

  return maxRecord[0].id + 1;
};

