import { LOCATION_BY_ID, LOCATIONS_META, SPLIT_BY_ID } from "../../shared/constants.js";

/**
 * Tinh thong ke gop (pooled) tu mang byCity (co cung kich thuoc mau n theo tung thanh pho).
 * Luu y: min, max, mean, std la chinh xac theo cong thuc phuong sai toan phan;
 * median gop chi la uoc luong tu cac trung vi thanh phan cho toi khi noi Backend GET /statistics.
 */
export function computePooledSummary(rows, countPerCity = 11696) {
  const valid = (rows || []).filter(
    (r) =>
      r &&
      Number.isFinite(Number(r.mean)) &&
      Number.isFinite(Number(r.min)) &&
      Number.isFinite(Number(r.max)) &&
      Number.isFinite(Number(r.std))
  );

  if (valid.length === 0) {
    return { count: 0, min: null, median: null, mean: null, max: null, std: null };
  }

  const totalCount = valid.reduce((acc, r) => acc + (Number(r.count) || countPerCity), 0);
  const weightedMean =
    valid.reduce((acc, r) => acc + Number(r.mean) * (Number(r.count) || countPerCity), 0) /
    totalCount;

  const variance =
    valid.reduce((acc, r) => {
      const n = Number(r.count) || countPerCity;
      const diff = Number(r.mean) - weightedMean;
      return acc + n * (Number(r.std) ** 2 + diff ** 2);
    }, 0) / totalCount;

  const medians = valid
    .map((r) => Number(r.median))
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => a - b);

  const mid = Math.floor(medians.length / 2);
  const approxMedian =
    medians.length === 0
      ? null
      : medians.length % 2 === 1
        ? medians[mid]
        : (medians[mid - 1] + medians[mid]) / 2;

  return {
    count: totalCount,
    min: Math.min(...valid.map((r) => Number(r.min))),
    median: approxMedian !== null ? Number(approxMedian.toFixed(2)) : null,
    mean: Number(weightedMean.toFixed(2)),
    max: Math.max(...valid.map((r) => Number(r.max))),
    std: Number(Math.sqrt(Math.max(0, variance)).toFixed(2)),
  };
}

export function sortCityRows(rows, sortKey = "mean", sortDir = "desc") {
  const factor = sortDir === "asc" ? 1 : -1;
  return [...(rows || [])].sort((a, b) => {
    if (sortKey === "location_id" || sortKey === "name") {
      const labelA =
        sortKey === "name" ? LOCATION_BY_ID[a.location_id]?.name || a.location_id : a.location_id;
      const labelB =
        sortKey === "name" ? LOCATION_BY_ID[b.location_id]?.name || b.location_id : b.location_id;
      return labelA.localeCompare(labelB, "vi") * factor;
    }
    const va = a[sortKey];
    const vb = b[sortKey];
    const aValid = va !== null && va !== undefined && Number.isFinite(Number(va));
    const bValid = vb !== null && vb !== undefined && Number.isFinite(Number(vb));
    if (!aValid && !bValid) return 0;
    if (!aValid) return 1;
    if (!bValid) return -1;
    return (Number(va) - Number(vb)) * factor;
  });
}

export function findCityExtremes(byCityRows) {
  const valid = (byCityRows || []).filter(
    (r) => r && r.mean !== null && r.mean !== undefined && Number.isFinite(Number(r.mean))
  );
  if (valid.length === 0) return { highest: null, lowest: null };
  const sorted = [...valid].sort((a, b) => Number(b.mean) - Number(a.mean));
  return { highest: sorted[0], lowest: sorted[sorted.length - 1] };
}

export function findMonthlyExtremes(monthlyRows, locationId) {
  if (!Array.isArray(monthlyRows) || monthlyRows.length === 0) {
    return { peak: null, trough: null };
  }
  const points = monthlyRows
    .map((m) => {
      let val = null;
      if (locationId && locationId !== "ALL") {
        val = m.values?.[locationId];
      } else {
        const vals = LOCATIONS_META.map((l) => m.values?.[l.id]).filter((v) =>
          Number.isFinite(Number(v))
        );
        val = vals.length ? vals.reduce((s, v) => s + Number(v), 0) / vals.length : null;
      }
      return { month: m.month, value: val !== null && val !== undefined ? Number(val) : null };
    })
    .filter((p) => p.value !== null && Number.isFinite(p.value));

  if (points.length === 0) return { peak: null, trough: null };
  const sorted = [...points].sort((a, b) => b.value - a.value);
  return { peak: sorted[0], trough: sorted[sorted.length - 1] };
}

export function getSkewPercent(mean, median) {
  if (
    !Number.isFinite(Number(mean)) ||
    !Number.isFinite(Number(median)) ||
    Number(median) <= 0
  ) {
    return null;
  }
  return Math.round(((Number(mean) - Number(median)) / Number(median)) * 100);
}

export function getSplitCountLabel(splitId, locationId) {
  const meta = SPLIT_BY_ID[splitId] || SPLIT_BY_ID.all;
  return locationId === "ALL" ? meta.countTotal : meta.countPerCity;
}

export function getScopeTitle(locationId) {
  if (!locationId || locationId === "ALL") return "Tổng quan 5 thành phố";
  const loc = LOCATION_BY_ID[locationId];
  return loc ? `${loc.name} (${loc.country})` : locationId;
}
