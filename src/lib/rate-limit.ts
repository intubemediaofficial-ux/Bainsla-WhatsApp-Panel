import { NextRequest } from "next/server";
import { HttpError } from "./api";

const hits = new Map<string, number[]>();

export function rateLimit(req: NextRequest, name: string, max: number, windowMs: number) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const key = `${name}|${ip}`;
  const now = Date.now();
  if (hits.size > 5000) for (const [k, list] of hits) if (now - list[list.length - 1] > 3600_000) hits.delete(k);
  const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max) throw new HttpError(429, "Too many requests. Please try again later.");
  hits.set(key, [...recent, now]);
}
