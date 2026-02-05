import http from "node:http";
import Fuse from "fuse.js";

import { data as dataOne } from "./data.ts";
import { dataTwo } from "./data-2.ts";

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

const data = [...dataOne, ...dataTwo]

const fuse = new Fuse(data, {
  keys: ["name"],
});

const getTodayISODate = () => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "00";
  const day = parts.find((part) => part.type === "day")?.value ?? "00";
  return `${year}-${month}-${day}`;
};

const sortHistoryDesc = (history: HistoryEntry[]) =>
  [...history].sort((a, b) => b.date.localeCompare(a.date));

const filterHistoryToToday = (history: HistoryEntry[], today: string) =>
  history.filter((entry) => entry.date <= today);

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

const getRandomPriceMultiplier = () => {
  const percent = 0.03 + Math.random() * 0.03;
  const direction = Math.random() < 0.5 ? -1 : 1;
  return 1 + direction * percent;
};

const applyPriceVariation = (price: number, multiplier: number) =>
  Math.max(0, price * multiplier);

const roundToCents = (price: number) => Math.round(price * 100) / 100;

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

    const today = getTodayISODate();
    const filteredHistory = filterHistoryToToday(match.history, today);

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ...match,
        history: filteredHistory,
      }),
    );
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
    const multiplier = getRandomPriceMultiplier();

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        currentPrice: roundToCents(
          applyPriceVariation(quote.currentPrice, multiplier),
        ),
        previousClosePrice: roundToCents(quote.previousClosePrice),
      }),
    );
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(3000, () => {
  console.log("Server listening on port 3000");
});
