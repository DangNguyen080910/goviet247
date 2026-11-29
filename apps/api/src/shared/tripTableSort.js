const collator = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });

export function tripSortDate(value) {
  return value == null || value === "" ? null : new Date(value).getTime();
}

export function tripSortNumber(value) {
  return value == null || value === "" ? null : Number(value);
}

export function sortTripRows(rows, getValue, direction) {
  if (!getValue) return rows;
  const missing = value => value == null || value === "" || Number.isNaN(value);
  const sign = direction === "desc" ? -1 : 1;
  return rows.map(row => ({ row, value: getValue(row) })).sort((a, b) => {
    if (missing(a.value)) return missing(b.value) ? 0 : 1;
    if (missing(b.value)) return -1;
    const order = typeof a.value === "number" && typeof b.value === "number"
      ? a.value - b.value
      : collator.compare(String(a.value), String(b.value));
    return sign * order;
  }).map(({ row }) => row);
}
