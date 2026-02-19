// controllers/flows.controller.js
/**
 * flows Controller
 * ---------------------------------------------------
 * Purpose:
 *  - Handle all flows-related operations
 */

import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

export const getFlows = async (req, res) => {
  try {
    let token;

    // Look for token in httpOnly cookie
    if (req.cookies?.access_token) {
      token = req.cookies.access_token;
    }

    const flowBuilderURL = process.env.FLOWS_API_URL || "https://manage.flows.contactpro.me/flows-api/";
    console.log(flowBuilderURL);
    const resp = await axios.get(`${flowBuilderURL}/flows`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    
    const nodes = await resp.data;
    const flows = nodes.filter((n) => n.type === "tab");
    res.json({ flows });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch Node-RED flows", error: err });
  }
};
