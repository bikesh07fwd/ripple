export function GraphLegend() {
  return (
    <ul className="legend">
      <li>An arrow points to the service that is needed</li>
      <li>
        <span className="line line-hard" /> Hard link
      </li>
      <li>
        <span className="line line-soft" /> Soft link
      </li>
      <li>
        <span className="line line-failure" /> Spread the failure
      </li>
    </ul>
  );
}
