import express from "express";
import { getTables, createTable, insertRecord, getRecords, updateRecord, deleteRecord, renameTable, deleteTable, bulkInsert } from "../controllers/table.controller.js";
import { protect } from "../middlewares/auth.middleware.js";

const tableRouter = express.Router();

tableRouter.get("/", getTables);
// tableRouter.get("/", getTableColumns);
tableRouter.post("/", createTable);
tableRouter.get("/:tableName/records", getRecords);
tableRouter.post("/:tableName/records", insertRecord);
tableRouter.put("/:tableName/records/:recordId", updateRecord);
tableRouter.delete("/:tableName/records/:recordId", deleteRecord);
tableRouter.put("/:tableName", renameTable);
tableRouter.delete("/:tableName", deleteTable);
tableRouter.post("/:tableName/bulk-insert", bulkInsert);



export default tableRouter;
