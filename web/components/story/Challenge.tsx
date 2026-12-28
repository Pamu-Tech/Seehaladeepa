"use client";
import { useEffect, useRef, useState } from "react";
import { formatDate } from "@/domain/dates";
import type { Challenge as ChallengeType, SingleChallenge, TimelineChallenge } from "@/domain/story/schema";
import { checkSingle, checkTimeline, type Placement, type TimelineResult } from "@/domain/story/engine";
import { fill } from "@/lib/format";
import { useI18n } from "../I18n";
import { EvidenceLink } from "../evidence/Blocks";
import { TwoClocks } from "../timeline/TwoClocks";

type Props<T> = { challenge: T; solved: boolean; onAnswer: (correct: boolean) => void };

export function Challenge({ challenge, ...rest }: Props<ChallengeType>) {
  const { t } = useI18n();
  return (
    <section className="challenge" aria-labelledby="challenge-title">
      <h3 id="challenge-title">{t.story.question}</h3>
      {challenge.kind === "single" ? <Single challenge={challenge} {...rest} /> : <Timeline challenge={challenge} {...rest} />}
    </section>
  );
}

function Single({ challenge, solved, onAnswer }: Props<SingleChallenge>) {
  const { t } = useI18n();
  const right = challenge.options.find((o) => o.correct)!;
  const [picked, setPicked] = useState<string | null>(solved ? right.id : null);
  const [checked, setChecked] = useState<string | null>(solved ? right.id : null);
  const [empty, setEmpty] = useState(false);
  const result = checked ? checkSingle(challenge, checked) : null;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!picked) return setEmpty(true);
        setChecked(picked);
        onAnswer(checkSingle(challenge, picked).correct);
      }}
    >
      <fieldset>
        <legend lang="en">{challenge.question}</legend>
        {challenge.options.map((o) => (
          <label key={o.id} className="option">
            <input
              type="radio"
              name={challenge.id}
              value={o.id}
              checked={picked === o.id}
              disabled={solved}
              onChange={() => {
                setPicked(o.id);
                setChecked(null);
                setEmpty(false);
              }}
            />
            <span lang="en">{o.text}</span>
          </label>
        ))}
      </fieldset>
      {!solved && (
        <>
          <button className="button" type="submit">{t.story.check}</button>
          <p className="hint">{t.story.attempts}</p>
        </>
      )}
      <div role="status">
        {empty && <p>{t.story.pickOne}</p>}
        {result && (
          <div className="feedback" data-correct={result.correct}>
            <p><strong>{result.correct ? t.story.right : t.story.tryAgain}</strong></p>
            <p lang="en">{result.feedback}</p>
          </div>
        )}
      </div>
      {result && <EvidenceLink claimIds={result.claimIds} about={result.text} />}
    </form>
  );
}

function Timeline({ challenge, solved, onAnswer }: Props<TimelineChallenge>) {
  const { locale, t } = useI18n();
  const [cards, setCards] = useState<Placement[]>(challenge.items.map((i) => ({ id: i.id, lane: null })));
  const [result, setResult] = useState<TimelineResult | null>(null);
  const [moved, setMoved] = useState<{ id: string; by: -1 | 1; announce: string } | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const item = (id: string) => challenge.items.find((i) => i.id === id)!;
  const names = (ids: string[]) => ids.map((id) => item(id).label).join(", ");

  // Keep the keyboard on the card that moved. At either end, use its other button.
  useEffect(() => {
    if (!moved) return;
    const same = buttons.current.get(`${moved.id}:${moved.by}`);
    (same && !same.disabled ? same : buttons.current.get(`${moved.id}:${-moved.by}`))?.focus();
  }, [moved]);

  if (solved)
    return (
      <>
        <div role="status" className="feedback" data-correct="true">
          <p><strong>{t.story.right}</strong></p>
          <p lang="en">{challenge.success}</p>
        </div>
        <TwoClocks items={challenge.items} />
      </>
    );

  const move = (index: number, by: -1 | 1) => {
    const next = [...cards];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setCards(next);
    setResult(null);
    setMoved({ id: cards[index].id, by, announce: `${item(cards[index].id).label}: ${index + by + 1} / ${cards.length}` });
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const r = checkTimeline(challenge, cards);
        setResult(r);
        onAnswer(r.correct);
      }}
    >
      <p className="legend-like" lang="en">{challenge.question}</p>
      <p className="hint order-end">{t.story.oldest}</p>
      <ol className="cards">
        {cards.map((c, index) => {
          const it = item(c.id);
          return (
            <li key={c.id}>
              <div className="card-head">
                <strong lang="en">{it.label}</strong>
                <span className="when">{formatDate(it.date, locale)}</span>
              </div>
              <fieldset>
                <legend>{t.story.lane}</legend>
                {(["event", "text"] as const).map((lane) => (
                  <label key={lane} className="option">
                    <input
                      type="radio"
                      name={`lane-${c.id}`}
                      checked={c.lane === lane}
                      onChange={() => {
                        setCards(cards.map((x) => (x.id === c.id ? { ...x, lane } : x)));
                        setResult(null);
                      }}
                    />
                    <span>{lane === "event" ? t.story.laneEvent : t.story.laneText}</span>
                  </label>
                ))}
              </fieldset>
              <div className="actions">
                {([-1, 1] as const).map((by) => (
                  <button
                    key={by}
                    type="button"
                    className="button quiet"
                    ref={(el) => {
                      if (el) buttons.current.set(`${c.id}:${by}`, el);
                      else buttons.current.delete(`${c.id}:${by}`);
                    }}
                    disabled={index + by < 0 || index + by >= cards.length}
                    onClick={() => move(index, by)}
                  >
                    {by === -1 ? t.story.earlier : t.story.later}
                    <span className="visually-hidden" lang="en">: {it.label}</span>
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="hint order-end">{t.story.newest}</p>
      <p role="status" className="visually-hidden">{moved?.announce}</p>
      <button className="button" type="submit">{t.story.check}</button>
      <div role="status">
        {result && !result.correct && (
          <div className="feedback" data-correct="false">
            {result.unplaced.length > 0 ? (
              <p>{t.story.needLane}</p>
            ) : (
              <>
                {result.wrongLane.length > 0 && <p>{fill(t.story.wrongLane, { items: names(result.wrongLane) })}</p>}
                {result.conflicts.slice(0, 1).map(([a, b]) => (
                  <p key={a}>{fill(t.story.wrongOrder, { a: item(a).label, b: item(b).label })}</p>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
