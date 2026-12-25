// Builds the SVG path of a link that goes through all of the given points.
// Between two points it draws an S-curve that starts and ends horizontally,
// so the pieces join smoothly.
export function buildLinkPath(points) {
  const [start, ...rest] = points;
  let path = `M ${start.x},${start.y}`;
  let previous = start;

  for (const point of rest) {
    const middleX = (previous.x + point.x) / 2;
    path += ` C ${middleX},${previous.y} ${middleX},${point.y} ${point.x},${point.y}`;
    previous = point;
  }
  return path;
}
