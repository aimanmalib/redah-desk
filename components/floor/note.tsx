import { Barcode } from "./barcode";
import { Stamp } from "./stamp";

export type NoteLine = { key: string; time: string; text: string };
export type NoteData = {
  id: string;
  district: string;
  address: string;
  destination?: string;
  stamp: string;
  lines: NoteLine[];
};

export function Note({
  note,
  labels,
  audit,
  followed = false,
}: {
  note: NoteData;
  labels: {
    title: string;
    order: string;
    district: string;
    deliver: string;
    log: string;
    open: string;
  };
  audit: string;
  followed?: boolean;
}) {
  const lines = note.lines.slice(-5);
  return (
    <section className="consignment" id="latest-order">
      <div className="note-title">
        <h2>{labels.title}</h2>
        <a href={audit}>{labels.open}</a>
      </div>
      <div className="note-paper">
        {followed && (
          <span className="note-parcel lane-box" aria-hidden="true" />
        )}
        <div className="note-address">
          <div className="note-identity">
            <p>
              <small>{labels.order}</small>
              <b className="font-mono">{note.id}</b>
            </p>
            <p>
              <small>{labels.district}</small>
              {note.district}
            </p>
          </div>
          <div className="p-3">
            <small>{labels.deliver}</small>
            {note.destination ? (
              <>
                <del>{note.address}</del>
                <strong className="block">{note.destination}</strong>
              </>
            ) : (
              <p>{note.address}</p>
            )}
            <Barcode id={note.id} />
          </div>
        </div>
        <div className="note-log">
          <small>{labels.log}</small>
          <ol>
            {lines.map((line, index) => (
              <li key={line.key}>
                <span className="font-mono">
                  {line.time !== lines[index - 1]?.time ? line.time : ""}
                </span>
                <span>{line.text}</span>
              </li>
            ))}
          </ol>
          <Stamp>{note.stamp}</Stamp>
        </div>
      </div>
    </section>
  );
}
