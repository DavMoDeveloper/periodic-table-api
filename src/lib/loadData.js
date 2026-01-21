import fs from "fs";
import path from "path";

let cache = null;

export function loadElements() {
  if (cache) return cache;

  const filePath = path.join(process.cwd(), "data", "elements.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  const data = JSON.parse(raw);

  if (!Array.isArray(data)) throw new Error("elements.json must be an array");

  // Normaliza para búsquedas rápidas (sin tocar la salida final)
  cache = data.map(e => ({
    ...e,
    _name_lc: String(e.name ?? "").toLowerCase(),
    _symbol_lc: String(e.symbol ?? "").toLowerCase(),
    _category_lc: String(e.category ?? "").toLowerCase(),
    _phase_lc: String(e.phase ?? "").toLowerCase(),
    _block_lc: String(e.block ?? "").toLowerCase(),
  }));

  return cache;
}
