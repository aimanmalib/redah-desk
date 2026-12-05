"use client";

import type { CSSProperties } from "react";
import { Tape } from "../../components/floor/tape";
import { useLocale } from "../../components/locale-provider";
import { clockTime } from "../../src/desk/format";
import type { DataMode } from "../../src/lib/clock";
import {
  fillHeadline,
  layoutOf,
  withEmbed,
  type DeskReport,
  type Story,
} from "../../src/stage/story";
import { Crossfade, StageDevices } from "./devices";
import { StageBar } from "./stage-bar";
import {
  useCanvasScale,
  useDeskReport,
  usePresentation,
  useStageKeys,
} from "./use-stage";

export function Stage({
  story,
  riderAvailable,
  initialReport,
  mode,
  demoNow,
  offlineModel,
}: {
  story: Story;
  riderAvailable: boolean;
  initialReport: DeskReport;
  mode: DataMode;
  demoNow: string;
  offlineModel: boolean;
}) {
  const { t } = useLocale();
  const presentation = usePresentation(
    story.beats.length,
    story.autoplay_seconds,
  );
  const beat = story.beats[presentation.beat - 1];
  const { desk, report } = useDeskReport(initialReport);
  const scale = useCanvasScale();
  useStageKeys(presentation.change, presentation.togglePlay);

  return (
    <div className="stage-viewport">
      <main
        className="stage-canvas"
        data-layout={layoutOf(beat, riderAvailable)}
        style={{ "--stage-scale": scale } as CSSProperties}
      >
        <div className="stage-headline">
          <Tape size="stage" parts={fillHeadline(t(beat.headline), report)} />
        </div>
        <iframe
          className="stage-desk"
          ref={desk}
          title={t("stage.frame.desk")}
          src={withEmbed(beat.ops)}
        />
        <StageDevices
          beat={beat}
          personas={story.personas}
          riderAvailable={riderAvailable}
          time={clockTime(report.at)}
        />
        <Crossfade className="stage-caption" text={t(beat.caption)} />
        <StageBar
          beat={beat}
          beatNumber={presentation.beat}
          mode={mode}
          demoNow={demoNow}
          offlineModel={offlineModel}
          playing={presentation.playing}
          atEnd={presentation.beat === story.beats.length}
          onReset={() => presentation.change("reset")}
          onNext={() => presentation.change("next")}
          onPlay={presentation.togglePlay}
        />
      </main>
    </div>
  );
}
