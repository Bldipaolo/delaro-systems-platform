import Image from "next/image";
export function Wordmark() {
  return (
    <div className="brand-mark">
      <Image src="/brand/delaro-mark.png" alt="" width={28} height={28} unoptimized />
      <span>
        DELARO<small>SYSTEMS</small>
      </span>
    </div>
  );
}
export function Horizon() {
  return (
    <svg className="rail-wave" aria-hidden="true" viewBox="0 0 260 132" fill="none">
      {Array.from({ length: 21 }, (_, i) => (
        <path
          key={i}
          d={
            "M-8 " + (120 - i * 2) + " C120 " + (95 + i * 3) + " 106 " + (10 + i * 2) + " 268 " + (10 + i * 3)
          }
          stroke="currentColor"
          strokeWidth=".6"
          opacity={0.03 + i * 0.006}
        />
      ))}
    </svg>
  );
}
