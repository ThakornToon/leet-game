export function calendarTick(value, maximum, element) {
  const tick = element("span", "calendar-tick", String(value));
  tick.style.left = `${value / maximum * 100}%`;
  return tick;
}

export function renderCalendarBookings(timeline, bookings, element) {
  const laneEnds = [];
  const ordered = bookings.map(([start, end], index) => ({ start, end, index }))
    .sort((a, b) => a.start - b.start || a.end - b.end);
  ordered.forEach(({ start, end, index }) => {
    let lane = laneEnds.findIndex((lastEnd) => lastEnd <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = end;
    const bar = element("div", "calendar-booking");
    bar.style.left = `${start / 30 * 100}%`;
    bar.style.width = `${(end - start) / 30 * 100}%`;
    bar.style.top = `${32 + lane * 19}px`;
    bar.title = `${index + 1}: [${start}, ${end})`;
    timeline.append(bar);
  });
  const overlayTop = 36 + Math.max(1, laneEnds.length) * 19;
  timeline.style.height = `${overlayTop + 43}px`;
  return overlayTop;
}
