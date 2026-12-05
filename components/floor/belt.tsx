import { CountUp } from "../count-up";

export function Belt({
  brand,
  lamps,
  others,
  label,
}: {
  brand: string;
  lamps: { source: string; lit: boolean }[];
  others: number;
  label: string;
}) {
  return (
    <div className="floor-belt">
      <div className="belt-track" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => (
          <span
            key={index}
            className="belt-parcel"
            style={{ animationDelay: `-${(index * 10) / 6}s` }}
          />
        ))}
      </div>
      <div className="belt-gate">
        <strong>{brand}</strong>
        <div>
          {lamps.map(({ source, lit }) => (
            <span
              key={source}
              className={
                lit ? "bg-lane text-foreground" : "bg-belt-edge text-lamp-off"
              }
            >
              {source}
            </span>
          ))}
        </div>
      </div>
      <div className="belt-exit">
        <CountUp value={others} />
        <p>{label}</p>
      </div>
    </div>
  );
}
