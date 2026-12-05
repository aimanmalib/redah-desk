"use client";

import { Mic } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../ui/button";

export function TalkButton({
  disabled,
  labels,
  start,
  stop,
}: {
  disabled: boolean;
  labels: { hold: string; tap: string; send: string };
  start: () => void;
  stop: () => void;
}) {
  const [touch, setTouch] = useState(false);
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    const pointer = matchMedia("(pointer: coarse)");
    const update = () => setTouch(pointer.matches);
    update();
    pointer.addEventListener("change", update);
    return () => pointer.removeEventListener("change", update);
  }, []);

  function press() {
    setTalking(true);
    start();
  }

  function release() {
    if (!talking) return;
    setTalking(false);
    stop();
  }

  return (
    <Button
      className="call-talk"
      size="lg"
      disabled={disabled}
      aria-pressed={talking}
      onClick={() => {
        if (!touch) return;
        if (talking) release();
        else press();
      }}
      onPointerDown={(event) => {
        if (touch || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press();
      }}
      onPointerUp={() => {
        if (!touch) release();
      }}
      onLostPointerCapture={() => {
        if (!touch) release();
      }}
      onKeyDown={(event) => {
        if (touch || ![" ", "Enter"].includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat) press();
      }}
      onKeyUp={(event) => {
        if (touch || ![" ", "Enter"].includes(event.key)) return;
        event.preventDefault();
        release();
      }}
      onBlur={release}
    >
      <Mic />
      {touch ? (talking ? labels.send : labels.tap) : labels.hold}
    </Button>
  );
}
