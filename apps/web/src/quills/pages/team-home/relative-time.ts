export function relativeTime(iso: string, locale: string, now = Date.now()) {
  const seconds = (Date.parse(iso) - now) / 1000;
  const distance = Math.abs(seconds);
  const [size, unit] =
    distance < 60
      ? ([1, "second"] as const)
      : distance < 3600
        ? ([60, "minute"] as const)
        : distance < 86400
          ? ([3600, "hour"] as const)
          : ([86400, "day"] as const);
  return new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: "short",
  }).format(Math.trunc(seconds / size), unit);
}
