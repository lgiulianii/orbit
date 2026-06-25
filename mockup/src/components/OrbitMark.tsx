export function OrbitMark({ size = 18, withWord = true, light = false }: { size?: number; withWord?: boolean; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-extrabold tracking-tight" style={{ color: light ? "#fff" : "#182045" }}>
      <span
        aria-hidden
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.33),
          background: "linear-gradient(135deg, #FDC43E, #3D7590)",
          display: "inline-block",
          boxShadow: "0 4px 14px rgba(61,117,144,0.35)",
        }}
      />
      {withWord && <span style={{ fontSize: Math.round(size * 0.9) }}>orbit</span>}
    </span>
  );
}
