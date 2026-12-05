import { CountUp } from "../count-up";

export type TapePart = ({ text: string } | { count: number }) & {
  stress?: boolean;
};

export function Tape({
  size,
  parts,
}: {
  size: "desk" | "stage" | "hero";
  parts: TapePart[];
}) {
  return (
    <h1
      className={`floor-tape floor-tape-${size}`}
      key={parts.map((part) => ("text" in part ? part.text : "#")).join("")}
      style={
        {
          "--tape-fit": parts.reduce(
            (length, part) => length + ("text" in part ? part.text.length : 3),
            0,
          ),
        } as React.CSSProperties
      }
    >
      <span className="floor-tape-paper">
        {parts.map((part, index) => (
          <span key={index} className={part.stress ? "text-follow" : undefined}>
            {"count" in part ? <CountUp value={part.count} /> : part.text}
          </span>
        ))}
      </span>
    </h1>
  );
}
