export function getTimeOfDayImage(date = new Date()): string {
  const hour = date.getHours();

  if (hour >= 5 && hour < 12) return "/images/Morning.png";
  if (hour >= 12 && hour < 17) return "/images/afternoon.png";
  if (hour >= 17 && hour < 21) return "/images/Evening.png";
  return "/images/Night.png";
}
