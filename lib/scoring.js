export function average(values, max) {
  if (values.length < 3) return null;
  let a = values.slice(0, 3);
  if ((Math.max(...a) - Math.min(...a)) * 3 > max) {
    if (values.length < 5) return null;
    a = values
      .slice(0, 5)
      .sort((x, y) => x - y)
      .slice(1, 4);
  }
  return Math.round((a.reduce((x, y) => x + y, 0) * 100) / 3) / 100;
}
export function score(levels, final) {
  let limits = final ? [20, 15, 10, 10, 5] : [10, 10, 10, 10];
  if (
    !Array.isArray(levels) ||
    levels.length !== limits.length ||
    !levels.every((x) => Number.isInteger(x) && x >= 0 && x <= 4)
  )
    throw Error("Invalid score");
  return levels.reduce((s, x, i) => s + (x * limits[i]) / 4, 0);
}
export function finalists(rows) {
  let a = rows
    .filter((r) => r.regional >= 24)
    .sort((x, y) => y.regional - x.regional);
  return a.filter((r, i) => i < 80 || r.regional === a[79].regional);
}
export function tranches(n) {
  let a = Math.round(n * 0.6);
  return [a, n - a];
}
