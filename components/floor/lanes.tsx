"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  laneBoxSize,
  laneChanges,
  type Lane,
  type LaneCause,
} from "../../src/desk/floor";
import { CountUp } from "../count-up";

const sizes = {
  narrow: {
    columns: {
      large: [10, 10, 5, 6],
      medium: [14, 14, 7, 8],
      small: [19, 19, 10, 12],
    },
    rows: { large: 7, medium: 9, small: 14 },
  },
  wide: {
    columns: {
      large: [19, 19, 11, 11],
      medium: [25, 25, 14, 14],
      small: [35, 35, 20, 20],
    },
    rows: { large: 5, medium: 7, small: 11 },
  },
};

export function Lanes({
  lanes,
  names,
  links,
  changed = [],
  revisions = {},
  highestRevision,
  followed,
  framed,
  viewingHour,
  causes,
  lines = [],
  decide,
}: {
  lanes: Lane[];
  names: string[];
  links: string[];
  changed?: string[];
  revisions?: Record<string, number>;
  highestRevision?: number;
  followed?: string;
  framed?: boolean;
  viewingHour?: boolean;
  causes?: Partial<Record<NonNullable<LaneCause>, string>>;
  lines?: { id: string; href: string; text: string }[][];
  decide?: { href: string; text: string };
}) {
  const [first] = useState(lanes);
  const [firstRow] = useState(
    () => highestRevision ?? Math.max(0, ...Object.values(revisions)),
  );
  const changedIds = new Set([
    ...changed,
    ...Object.keys(revisions).filter(
      (id) => !viewingHour && revisions[id] > firstRow,
    ),
  ]);
  const stage = useRef<HTMLDivElement>(null);
  const positions = useRef(
    new Map<string, { rect: DOMRect; lane: string | undefined }>(),
  );
  const [arrivals, setArrivals] = useState<number[]>([]);
  const counts = lanes.map(({ ids }) => ids.length);
  const tags = laneChanges(first, lanes, viewingHour);
  const narrow = laneBoxSize(counts, sizes.narrow.columns, sizes.narrow.rows);
  const wide = laneBoxSize(counts, sizes.wide.columns, sizes.wide.rows);

  useLayoutEffect(() => {
    const parcels = Array.from(
      stage.current?.querySelectorAll<HTMLElement>("[data-parcel]") ?? [],
    );
    const next = new Map(
      parcels.map((parcel) => [
        parcel.dataset.parcel!,
        {
          rect: parcel.getBoundingClientRect(),
          lane: parcel.closest("section")?.dataset.lane,
        },
      ]),
    );
    const previous = positions.current;
    positions.current = next;
    if (!previous.size) return;
    const moved = new Set<number>();
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    let delay = 0;
    for (const parcel of parcels) {
      const id = parcel.dataset.parcel!;
      const prior = previous.get(id);
      const current = next.get(id)!;
      if (prior?.lane === current.lane) continue;
      if (!viewingHour && (id === followed || revisions[id] > firstRow))
        moved.add(Number(current.lane));
      if (reduced) continue;
      const from = prior
        ? `translate(${prior.rect.x - current.rect.x}px, ${prior.rect.y - current.rect.y}px)`
        : "translateY(-38px)";
      parcel.getAnimations().forEach((animation) => animation.cancel());
      parcel.animate([{ transform: from }, { transform: "none" }], {
        duration: id === followed ? 1300 : 900,
        delay: prior ? 0 : delay++ * 9,
        easing: "cubic-bezier(.16, 1, .3, 1)",
        fill: "backwards",
      });
    }
    if (moved.size) {
      const frame = requestAnimationFrame(() =>
        setArrivals((old) => [...new Set([...old, ...moved])]),
      );
      return () => cancelAnimationFrame(frame);
    }
  }, [lanes, followed, viewingHour, revisions, firstRow]);

  return (
    <div
      className="floor-lanes"
      ref={stage}
      data-narrow={narrow}
      data-wide={wide}
      data-framed={framed}
    >
      {lanes.map(({ ids }, index) => {
        const boxes = ids.includes(followed ?? "")
          ? [...ids.filter((id) => id !== followed), followed!]
          : ids;
        const tag = tags[index];
        return (
          <section className="floor-lane" key={index} data-lane={index}>
            <div className="lane-boxes" aria-hidden="true">
              {boxes.map((id) => (
                <span
                  className="lane-box"
                  data-parcel={id}
                  data-changed={changedIds.has(id)}
                  data-followed={id === followed}
                  key={id}
                />
              ))}
            </div>
            {!framed &&
              lines[index]?.map((line) => (
                <a className="lane-order" href={line.href} key={line.id}>
                  <b className="font-mono">{line.id}</b> {line.text}
                </a>
              ))}
            <div className="lane-footer">
              <a className="lane-total" href={links[index]}>
                <span
                  className={
                    arrivals.includes(index) && !viewingHour
                      ? "text-follow"
                      : undefined
                  }
                >
                  <CountUp value={ids.length} />
                </span>
                <span>{names[index]}</span>
              </a>
              {tag && (
                <span className="lane-change">
                  {tag.delta > 0 ? "+" : ""}
                  {tag.delta} {tag.cause && causes?.[tag.cause]}
                </span>
              )}
              {!framed && index === 3 && ids.length > 0 && decide && (
                <a className="lane-decide" href={decide.href}>
                  {decide.text}
                </a>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
