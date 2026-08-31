import { Router } from "express";
import { searchEmails } from "@/services/searchService";
import { requireAuth } from "@/middleware/auth";

export const searchRouter = Router();

searchRouter.get("/", requireAuth, async (req, res) => {
  const q = String(req.query.q ?? "");
  if (!q) return res.json([]);
  const results = await searchEmails(q);
  res.json(results);
});
