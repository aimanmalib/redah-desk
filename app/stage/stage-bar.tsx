import { Button } from "../../components/ui/button";
import { useLocale } from "../../components/locale-provider";
import { fill } from "../../src/desk/format";
import type { DataMode } from "../../src/lib/clock";
import { railState, type Beat } from "../../src/stage/story";

function stageReplayLabel(demoNow: string, locale: string, template: string) {
  const date = new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(demoNow));
  return fill(template, { date });
}

export function StageBar({
  beat,
  beatNumber,
  mode,
  demoNow,
  offlineModel,
  playing,
  atEnd,
  onReset,
  onNext,
  onPlay,
}: {
  beat: Beat;
  beatNumber: number;
  mode: DataMode;
  demoNow: string;
  offlineModel: boolean;
  playing: boolean;
  atEnd: boolean;
  onReset: () => void;
  onNext: () => void;
  onPlay: () => void;
}) {
  const { t } = useLocale();
  return (
    <footer className="stage-bar">
      <span className="stage-wordmark">{t("app.name")}</span>
      <ol className="stage-rail" aria-label={t("stage.story")}>
        {railState(beat, 7).map((state, index) => (
          <li
            key={index}
            data-state={state}
            aria-current={state === "current" ? "step" : undefined}
          >
            {t(`stage.rail.${index + 1}`)}
          </li>
        ))}
      </ol>
      <div className="stage-controls">
        <Button variant="outline" onClick={onReset}>
          {t("stage.reset")}
        </Button>
        <Button className="stage-play" onClick={onPlay} aria-pressed={playing}>
          {t(playing ? "stage.pause" : "stage.play")}
        </Button>
        <Button variant="outline" onClick={onNext} disabled={atEnd}>
          {t("stage.next")}
        </Button>
      </div>
      <StageMode mode={mode} demoNow={demoNow} offlineModel={offlineModel} />
      <StageLanguage beatNumber={beatNumber} />
    </footer>
  );
}

function StageLanguage({ beatNumber }: { beatNumber: number }) {
  const { locale, t } = useLocale();
  return (
    <form
      className="stage-language"
      action="/stage/language"
      method="post"
      aria-label={t("stage.language")}
    >
      <input type="hidden" name="beat" value={beatNumber} />
      {(["ms", "en"] as const).map((choice) => (
        <Button
          key={choice}
          variant="outline"
          type="submit"
          name="locale"
          value={choice}
          aria-label={t(`lang.${choice}`)}
          aria-pressed={locale === choice}
        >
          {t(`stage.language.${choice}`)}
        </Button>
      ))}
    </form>
  );
}

function StageMode({
  mode,
  demoNow,
  offlineModel,
}: {
  mode: DataMode;
  demoNow: string;
  offlineModel: boolean;
}) {
  const { locale, t } = useLocale();
  const replay = mode === "recorded";
  const modeTitle = replay
    ? fill(t("header.data_recorded"), {
        time: new Intl.DateTimeFormat(locale === "ms" ? "ms-MY" : "en-MY", {
          timeZone: "Asia/Kuala_Lumpur",
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        }).format(new Date(demoNow)),
      })
    : t("header.data_live");
  return (
    <div className="stage-mode" data-offline-model={offlineModel}>
      <span title={modeTitle}>
        {replay
          ? stageReplayLabel(demoNow, locale, t("stage.mode.replay"))
          : t("stage.mode.live")}
      </span>
      <span title={t("header.orders_synthetic.title")}>
        {t("header.orders_synthetic")}
      </span>
      {offlineModel && (
        <span title={t("header.model_offline")}>
          {t("stage.mode.rules_only")}
        </span>
      )}
    </div>
  );
}
