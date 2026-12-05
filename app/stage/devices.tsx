import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { BatteryFull, Signal } from "lucide-react";
import { useLocale } from "../../components/locale-provider";
import {
  focusOf,
  visibleDevices,
  withEmbed,
  type Beat,
  type Device,
  type Persona,
  type Story,
} from "../../src/stage/story";

export function Crossfade({
  text,
  className,
}: {
  text: string;
  className: string;
}) {
  const [lines, setLines] = useState({ current: text, previous: "" });
  if (lines.current !== text)
    setLines({ current: text, previous: lines.current });
  return (
    <p className={`stage-fade ${className}`}>
      {lines.previous && (
        <span
          key={lines.previous}
          className="stage-fade-out"
          aria-hidden="true"
        >
          {lines.previous}
        </span>
      )}
      <span key={text} className={lines.previous ? "stage-fade-in" : undefined}>
        {text}
      </span>
    </p>
  );
}

function Slide<T>({
  content,
  className,
  children,
}: {
  content: T | null;
  className: string;
  children: (value: T) => ReactNode;
}) {
  const [last, setLast] = useState(content);
  if (content && content !== last) setLast(content);
  const exiting = !content && last !== null;
  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => setLast(null), 700);
    return () => window.clearTimeout(timer);
  }, [exiting]);
  const value = content ?? last;
  if (!value) return null;
  return (
    <div
      className={`stage-slide ${className}`}
      data-exiting={exiting}
      inert={exiting}
    >
      {children(value)}
    </div>
  );
}

function Phone({
  device,
  path,
  persona,
  role,
  status,
  time,
}: {
  device: Device;
  path: string;
  persona: Persona;
  role: string;
  status: string;
  time: string;
}) {
  return (
    <>
      <p className="stage-persona">
        <strong>{persona.name}</strong> {role}, {persona.place}
      </p>
      <Crossfade text={status} className="stage-phone-status" />
      <div className="stage-phone">
        <div className="stage-status-bar">
          <time>{time}</time>
          <span className="stage-island" aria-hidden="true" />
          <span className="stage-status-icons" aria-hidden="true">
            <Signal size={15} />
            <BatteryFull size={18} />
          </span>
        </div>
        <iframe
          key={path}
          title={`${persona.name} · ${role}`}
          src={withEmbed(path)}
          allow={device === "buyer" ? "microphone" : undefined}
        />
      </div>
    </>
  );
}

function FocusRings({
  shown,
  focused,
}: {
  shown: Device[];
  focused: Device[];
}) {
  return [0, 1].map((index) => {
    const device = focused[index];
    return (
      <div
        key={index}
        className="stage-focus"
        data-active={Boolean(device)}
        style={
          {
            "--phone-slot": Math.max(0, shown.indexOf(device)),
          } as CSSProperties
        }
        aria-hidden="true"
      />
    );
  });
}

function BuyerQr({ label }: { label: string }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <figure
      className="stage-qr"
      style={{ visibility: loaded ? "visible" : "hidden" }}
    >
      {/* The endpoint serves a 120 px QR directly and may answer 404. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/api/public/qr"
        alt=""
        width={120}
        height={120}
        ref={(image) => {
          if (image?.complete && image.naturalWidth) setLoaded(true);
        }}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function StageDevices({
  beat,
  personas,
  riderAvailable,
  time,
}: {
  beat: Beat;
  personas: Story["personas"];
  riderAvailable: boolean;
  time: string;
}) {
  const { t } = useLocale();
  const shown = visibleDevices(beat, riderAvailable);
  return (
    <>
      <Slide content={beat.side} className="stage-side">
        {(side) => (
          <iframe title={t("stage.frame.side")} src={withEmbed(side)} />
        )}
      </Slide>
      {(["buyer", "rider"] as const).map((device) => (
        <Slide
          key={device}
          content={shown.includes(device) ? beat : null}
          className={`stage-device stage-device-${device}`}
        >
          {(current) => (
            <Phone
              device={device}
              path={(device === "buyer" ? current.chat : current.rider)!}
              persona={current.personas?.[device] ?? personas[device]}
              role={t(`stage.role.${device}`)}
              status={t(current.status[device]!)}
              time={time}
            />
          )}
        </Slide>
      ))}
      <FocusRings shown={shown} focused={focusOf(beat, riderAvailable)} />
      {shown.includes("buyer") && <BuyerQr label={t("stage.try")} />}
    </>
  );
}
