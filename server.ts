import http from "node:http";
import Fuse from "fuse.js";

import { data } from "./data.ts";

type AssetType = "Stock" | "ETF" | "Crypto";

type HistoryEntry = {
  date: string;
  price: number;
};

type Asset = {
  description: string;
  name: string;
  type: AssetType;
  history: HistoryEntry[];
};

const fuse = new Fuse(data, {
  keys: ["name"],
});

const getTodayISODate = () => new Date().toISOString().slice(0, 10);

const sortHistoryDesc = (history: HistoryEntry[]) =>
  [...history].sort((a, b) => b.date.localeCompare(a.date));

const getPriceForDate = (history: HistoryEntry[], date: string) => {
  const sorted = sortHistoryDesc(history);
  const match = sorted.find((entry) => entry.date === date);

  if(!match) {
    throw new Error('No match found')
  }

  return match?.price ?? sorted[0]?.price ?? 0;
};

const getQuoteForDate = (history: HistoryEntry[], date: string) => {
  const sorted = sortHistoryDesc(history);
  const todayIndex = sorted.findIndex((entry) => entry.date === date);
  const currentIndex = todayIndex === -1 ? 0 : todayIndex;
  return {
    currentPrice: sorted[currentIndex]?.price ?? 0,
    previousClosePrice: sorted[currentIndex + 1]?.price ?? 0,
  };
};

const server = http.createServer((req, res) => {
  if (!req.url || !req.method) {
    res.writeHead(400, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Bad request" }));
    return;
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);
  const { pathname } = url;

  if (req.method === "GET" && pathname === "/search") {
    const q = url.searchParams.get("q");

    if (!q) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing q query parameter" }));
      return;
    }

    const today = getTodayISODate();
    const results = fuse.search(q, { limit: 20 });
    const matches = results.map((result) => ({
      description: result.item.description,
      name: result.item.name,
      type: result.item.type,
      price: getPriceForDate(result.item.history, today),
    }));

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ count: matches.length, matches }));
    return;
  }

  if (req.method === "GET" && pathname === "/history") {
    const nameParam = url.searchParams.get("name");

    if (!nameParam) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing name query parameter" }));
      return;
    }

    const nameLower = nameParam.toLowerCase();
    const match = data.find((item) => item.name.toLowerCase() === nameLower);

    if (!match) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(match));
    return;
  }

  if (req.method === "GET" && pathname === "/quote") {
    const nameParam = url.searchParams.get("name");

    if (!nameParam) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing name query parameter" }));
      return;
    }

    const nameLower = nameParam.toLowerCase();
    const match = data.find((item) => item.name.toLowerCase() === nameLower);

    if (!match) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Not found" }));
      return;
    }

    const today = getTodayISODate();
    const quote = getQuoteForDate(match.history, today);

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(quote));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(3000, () => {
  console.log("Server listening on port 3000");
});
