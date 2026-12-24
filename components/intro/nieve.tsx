const COPOS = Array.from({ length: 70 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1
  return { x: r(1) * 100, d: 0.25 + r(2) * 0.55, dur: 7 + r(3) * 9, ret: -r(4) * 16, deriva: (r(5) - 0.5) * 8 }
})

export function Nieve() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {COPOS.map((c, i) => (
        <span
          key={i}
          className="copo"
          style={{
            left: `${c.x}%`,
            width: `${c.d}cqw`,
            height: `${c.d}cqw`,
            animationDuration: `${c.dur}s`,
            animationDelay: `${c.ret}s`,
            ['--deriva' as string]: `${c.deriva}cqw`,
          }}
        />
      ))}
    </div>
  )
}
