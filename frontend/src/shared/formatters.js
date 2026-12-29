export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return Number(value).toLocaleString("vi-VN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatInteger(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return Math.round(Number(value)).toLocaleString("vi-VN");
}

export function formatPm25(value) {
  return formatNumber(value, 2);
}

export function formatSigned(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  const n = Number(value);
  const absFormatted = formatNumber(Math.abs(n), decimals);
  if (n > 0) return `+${absFormatted}`;
  if (n < 0) return `−${absFormatted}`;
  return absFormatted;
}

export function formatDateVn(isoDateStr) {
  if (!isoDateStr || typeof isoDateStr !== "string") return "—";
  const match = isoDateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDateStr;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatUtcDateTime(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mi = String(d.getUTCMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${mi} UTC`;
}

export function formatLocalDateTime(isoStr, timeZone) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(d);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.day}/${map.month}/${map.year} ${map.hour}:${map.minute}`;
  } catch {
    return formatUtcDateTime(isoStr);
  }
}

export function formatShortLocalHour(isoStr, timeZone) {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(d);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.day}/${map.month} ${map.hour}h`;
  } catch {
    return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  }
}

export function getPm25Level(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return { label: "Chưa có dữ liệu", tone: "sky" };
  }
  const v = Number(value);
  if (v <= 12) return { label: "Tốt", tone: "mint" };
  if (v <= 35.4) return { label: "Trung bình", tone: "sky" };
  if (v <= 55.4) return { label: "Nhạy cảm", tone: "amber" };
  return { label: "Kém / Cao", tone: "rose" };
}
