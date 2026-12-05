import { Stamp } from "./stamp";

export function Sheet({
  title,
  children,
  stamp,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  stamp?: string;
  className?: string;
}) {
  return (
    <section className={`floor-sheet ${className}`}>
      <h2>{title}</h2>
      {children}
      {stamp && <Stamp>{stamp}</Stamp>}
    </section>
  );
}
