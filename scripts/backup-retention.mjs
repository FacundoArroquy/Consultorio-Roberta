// Política de retención de respaldos: todo lo de los últimos 30 días, y el primero de cada mes
// durante 12 meses. Lo demás se borra. Lee las claves del bucket por stdin e imprime las que sobran.
const KEY_DATE =
  /(?:db|storage)-(\d{4})(\d{2})(\d{2})T\d{6}Z\.(?:dump|tar)\.gpg$/;
const DAY = 86_400_000;

export function backupDate(key) {
  const match = KEY_DATE.exec(key);
  return match
    ? new Date(
        Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
      )
    : null;
}

export function selectExpired(
  keys,
  now = new Date(),
  { dailyDays = 30, monthlyMonths = 12 } = {},
) {
  const dated = keys.flatMap((key) => {
    const date = backupDate(key);
    return date
      ? [{ key, date, kind: key.includes("storage-") ? "storage" : "db" }]
      : [];
  });
  const firstOfMonth = new Map();
  for (const item of [...dated].sort((a, b) => a.key.localeCompare(b.key))) {
    const id = `${item.kind}:${item.key.match(/-(\d{6})\d{2}T/)?.[1]}`;
    if (!firstOfMonth.has(id)) firstOfMonth.set(id, item.key);
  }
  const monthlyCutoff = new Date(now);
  monthlyCutoff.setUTCMonth(monthlyCutoff.getUTCMonth() - monthlyMonths);
  return dated
    .filter(({ key, date }) => {
      if (now.getTime() - date.getTime() <= dailyDays * DAY) return false;
      return !(
        date >= monthlyCutoff && [...firstOfMonth.values()].includes(key)
      );
    })
    .map(({ key }) => key)
    .sort();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let input = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) input += chunk;
  const keys = input
    .split("\n")
    .map((line) => line.trim().split(/\s+/).pop())
    .filter(Boolean);
  for (const key of selectExpired(keys)) console.log(key);
}
