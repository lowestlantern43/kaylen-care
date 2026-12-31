import {familyExperienceSchemaReady} from "../services/familyExperienceSchema.js";
import { Router } from "express";
import { query } from "../db/pool.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const healthRouter = Router();

healthRouter.get("/", (req, res) => {
  res.json({
    data: {
      ok: true,
      service: "familytrack-backend",
      release: "family-experience-2026-12-31",
      familyExperienceReady: familyExperienceSchemaReady(),
      checkedAt: new Date().toISOString(),
    },
    error: null,
  });
});

healthRouter.get(
  "/db",
  asyncHandler(async (req, res) => {
    await query("SELECT 1");
    res.json({ data: { ok: true, database: "connected" }, error: null });
  }),
);
