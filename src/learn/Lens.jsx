// Vector reticle remains legible when the adaptive WebGL buffer is reduced.
// Tick positions and the linked 3D meniscus use the same reading in mL.
export function Lens({ value }) {
  const mid = Math.round(value * 100)
  const base = Math.floor(mid / 10)
  return (
    <div className="optic" hidden aria-hidden="true">
      <svg className="lens-edge" viewBox="0 0 120 120">
        <defs>
          <linearGradient id="glass-edge">
            <stop stopColor="#a1b9c7" />
            <stop offset=".14" stopColor="white" />
            <stop offset=".23" stopColor="#ccd6dd" />
            <stop offset=".7" stopColor="#f7f6f0" />
            <stop offset="1" stopColor="#839ca5" />
          </linearGradient>
          <linearGradient id="permanganate">
            <stop stopColor="#451350" />
            <stop offset=".19" stopColor="#c890df" />
            <stop offset=".28" stopColor="#793996" />
            <stop offset=".79" stopColor="#481258" />
            <stop offset=".96" stopColor="#a253b2" />
          </linearGradient>
        </defs>
        <rect width="120" height="120" fill="#d7e0e4" opacity=".45" />
        <rect width="78" x="20" height="120" fill="url(#glass-edge)" />
        <path d="M24 60Q55 68 94 60V120H24Z" fill="url(#permanganate)" stroke="#421340" />
        <path d="M25 61Q60 55 94 61Q60 68 25 61" fill="#31073e" opacity=".56" />
        {Array.from({ length: 21 }, (_, i) => {
          const tick = base - 10 + i,
            y = 60 + (tick * 10 - mid) * 0.6
          return tick < 0 ? null : (
            <g key={tick} transform={'translate(0 ' + y + ')'} fill={y > 60 ? '#ffffff' : '#142334'}>
              <rect x="26" y="-.55" width={tick % 5 ? 12 : 23} height="1.1" />
              {tick % 5 === 0 && (
                <text x="54" y="4" fontWeight="650" fontSize="13">
                  {(tick / 10).toFixed(1)}
                </text>
              )}
            </g>
          )
        })}
        <path d="M0 60H120" stroke="#08e9ff" strokeDasharray="4 3" strokeWidth="1.2" />
        <path d="M39 0V120" stroke="#fff" opacity=".37" strokeWidth="4" />
      </svg>
      <strong>{value.toFixed(2)} mL</strong>
    </div>
  )
}
