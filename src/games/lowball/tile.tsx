export default function Tile() {
  return (
    <svg viewBox="0 0 400 300" className="size-full" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="400" height="300" fill="#12385a" />
      <g fontFamily="var(--ff-display)" fontWeight="800" textAnchor="middle">
        <text x="90" y="210" fontSize="150" fill="#62d2ff">1</text>
        <text x="205" y="190" fontSize="110" fill="#62d2ff" opacity=".6">2</text>
        <text x="300" y="175" fontSize="80" fill="#62d2ff" opacity=".35">3</text>
      </g>
    </svg>
  );
}
