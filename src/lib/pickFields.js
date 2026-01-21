export function pickFields(obj, fields) {
  if (!fields || fields.length === 0) {
    const { _name_lc, _symbol_lc, _category_lc, _phase_lc, _block_lc, ...clean } = obj;
    return clean;
  }
  const out = {};
  for (const f of fields) out[f] = obj[f];
  return out;
}
