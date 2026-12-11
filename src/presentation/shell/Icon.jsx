const paths = {
  home: "m3 11 9-8 9 8 M6 10v10h12V10 M10 20v-6h4v6",
  track:
    "M6 3h12a3 3 0 0 1 3 3v5a5 5 0 0 1-5 5h-2v2a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z M7 7h10 M7 11h5 M7 16h2",
  flag: "M5 22V3m0 1c5-3 9 3 15 0v10c-6 3-10-3-15 0 M10 4v5m5 0v5",
  lab: "M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3 M8 15h8",
  wheel:
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-7a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM4 10l6 2m10-2-6 2m-2 2v7",
  gear: "M5 6v12m7-12v12m7-12v6H5 M3 6h4m3 0h4m3 0h4M3 18h4m3 0h4",
  park: "M4 3h16v18H4z M10 17V7h3a3 3 0 0 1 0 6h-3",
  mirror: "M4 8h14l3 4-3 4H4l-2-2v-4z M8 11h6m-4 3h7",
  hill: "M3 19h18M4 15l15-9m-9 6-2-4 6-4 3 4 M6 15h1m9-5 1-1",
  curve: "M4 20c6 0 8-3 8-6s-1-5 2-7c2-1 4-2 6-2 M4 15c3 0 4-1 4-3 0-4 1-7 4-9",
  corner: "M5 21V4h15m-10 17V9h10",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  back: "M19 12H5m6-6-6 6 6 6",
  pad: "M7 7h10a3 3 0 0 1 3 2l2 6a3 3 0 0 1-5 3l-2-2H9l-2 2a3 3 0 0 1-5-3l2-6a3 3 0 0 1 3-2Zm1 3v5m-2.5-2.5h5m5.5-1h.1m2 2h.1",
  diagram: "M5 8h14v8H5z M3 10v4m18-4v4M9 8V5m6 3V5m-6 11v3m6-3v3",
};
export function Icon({ name, size = 22, className }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={paths[name] ?? paths.track} />
    </svg>
  );
}
