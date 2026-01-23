import express from "express";
import rateLimit from "express-rate-limit";
import { loadElements } from "./lib/loadData.js";
import { pickFields } from "./lib/pickFields.js";

const app = express();
app.set("trust proxy", 1);
app.use(express.json());

// Rate limit básico en tu backend
app.use(rateLimit({
  windowMs: 60_000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
}));

// Seguridad extra (opcional pero MUY recomendada) para que no consuman por fuera de RapidAPI
const RAPIDAPI_PROXY_SECRET = process.env.RAPIDAPI_PROXY_SECRET;
app.use((req, res, next) => {
  if (!RAPIDAPI_PROXY_SECRET) return next();
  const secret = req.header("x-rapidapi-proxy-secret");
  if (secret !== RAPIDAPI_PROXY_SECRET) {
    return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Invalid proxy secret" } });
  }
  next();
});

app.get("/health", (req, res) => res.json({ ok: true }));

// GET /v1/elements?name=&symbol=&number=&period=&group=&phase=&block=&category=&fields=&limit=&offset=
app.get("/v1/elements", (req, res) => {
  const elements = loadElements();

  const {
    name,
    symbol,
    number,
    period,
    group,
    phase,
    block,
    category,
    fields,
    limit = "50",
    offset = "0",
  } = req.query;

  const nameLc = name ? String(name).toLowerCase() : "";
  const symbolLc = symbol ? String(symbol).toLowerCase() : "";
  const categoryLc = category ? String(category).toLowerCase() : "";
  const phaseLc = phase ? String(phase).toLowerCase() : "";
  const blockLc = block ? String(block).toLowerCase() : "";

  const nNumber = number !== undefined ? Number(number) : null;
  const nPeriod = period !== undefined ? Number(period) : null;
  const nGroup = group !== undefined ? Number(group) : null;

  let out = elements;

  if (nameLc) out = out.filter(e => e._name_lc.includes(nameLc));
  if (symbolLc) out = out.filter(e => e._symbol_lc === symbolLc);
  if (categoryLc) out = out.filter(e => e._category_lc.includes(categoryLc));
  if (phaseLc) out = out.filter(e => e._phase_lc === phaseLc);
  if (blockLc) out = out.filter(e => e._block_lc === blockLc);

  if (Number.isFinite(nNumber)) out = out.filter(e => Number(e.number) === nNumber);
  if (Number.isFinite(nPeriod)) out = out.filter(e => Number(e.period) === nPeriod);
  if (Number.isFinite(nGroup)) out = out.filter(e => Number(e.group) === nGroup);

  const fieldList = fields ? String(fields).split(",").map(s => s.trim()).filter(Boolean) : null;

  const lim = Math.max(1, Math.min(200, Number(limit) || 50));
  const off = Math.max(0, Number(offset) || 0);

  const page = out.slice(off, off + lim).map(e => pickFields(e, fieldList));

  res.json({
    total: out.length,
    limit: lim,
    offset: off,
    data: page,
  });
});

// GET /v1/elements/:symbol
app.get("/v1/elements/:symbol", (req, res) => {
  const elements = loadElements();
  const symbol = (req.params.symbol || "").trim().toLowerCase();

  const el = elements.find(e => (e.symbol || "").trim().toLowerCase() === symbol);
  
  if (!el) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Element not found" } });

  res.json(pickFields(el, null));
});

// GET /v1/elements/number/:number
app.get("/v1/elements/number/:number", (req, res) => {
  const elements = loadElements();
  const n = Number(req.params.number);

  if (!Number.isFinite(n)) {
    return res.status(400).json({ error: { code: "INVALID_PARAM", message: "number must be numeric" } });
  }

  const el = elements.find(e => Number(e.number) === n);
  if (!el) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Element not found" } });

  res.json(pickFields(el, null));
});

// PREMIUM: POST /v1/elements/bulk
app.post("/v1/elements/bulk", (req, res) => {
  const { symbols, fields } = req.body ?? {};

  if (!Array.isArray(symbols) || symbols.length === 0) {
    return res.status(400).json({ error: { code: "INVALID_BODY", message: "symbols must be a non-empty array" } });
  }
  if (symbols.length > 80) {
    return res.status(400).json({ error: { code: "LIMIT", message: "Max 80 symbols per request" } });
  }

  const elements = loadElements();
  const wanted = new Set(symbols.map(s => String(s).toLowerCase()));

  const fieldList = Array.isArray(fields) ? fields.map(f => String(f)) : null;

  const out = elements
    .filter(e => wanted.has(e._symbol_lc))
    .map(e => pickFields(e, fieldList));

  res.json({ count: out.length, data: out });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`API running on :${port}`));
