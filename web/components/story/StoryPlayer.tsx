"use client";
import Link from "@/components/Link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { EvidenceBundle } from "@/domain/evidence/schema";
import type { Chapter } from "@/domain/story/schema";
import { availableChoices, badges, findNode, reduce, restoreProgress, startProgress, type Action } from "@/domain/story/engine";
import { fill } from "@/lib/format";
import { basePath } from "@/lib/site";
import { progressStore, useHydrated } from "@/lib/store";
import { useI18n } from "../I18n";
import { Blocks } from "../evidence/Blocks";
import { EvidenceProvider } from "../evidence/EvidenceProvider";
import type { MapData } from "../timeline/RouteMap";
import { Challenge } from "./Challenge";
import { PanelView } from "./Panels";
import { SceneArt } from "./SceneArt";

type Props = { chapter: Chapter; bundle: EvidenceBundle; map: MapData & { island: string }; next: { id: string; title: string } | null };

export function StoryPlayer({ chapter, bundle, map, next }: Props) {
  const { locale, t } = useI18n();
  const hydrated = useHydrated();
  const saved = progressStore.use();
  const restored = restoreProgress(chapter, saved[chapter.id]);
  const progress = restored.status === "ok" ? restored.progress : startProgress(chapter);
  const node = findNode(chapter, progress.current);
  const choices = availableChoices(chapter, progress);
  const [touched, setTouched] = useState(false);
  const [run, setRun] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  /** Always works from what is stored, so two quick actions cannot overwrite each other. */
  const act = useCallback(
    (action: Action) => {
      const all = progressStore.get();
      const r = restoreProgress(chapter, all[chapter.id]);
      const before = r.status === "ok" ? r.progress : startProgress(chapter);
      const after = reduce(chapter, before, action);
      if (after === before) return before;
      progressStore.set({ ...all, [chapter.id]: after });
      if (after.current !== before.current || action.type === "restart") moveFocus.current = true;
      return after;
    },
    [chapter],
  );
  const go = (action: Action) => {
    setTouched(true);
    const before = progress.current;
    const after = act(action);
    if (after.current !== before) window.history.pushState(null, "", `#${after.current}`);
  };

  // The browser's own Back and Forward buttons move between visited scenes.
  useEffect(() => {
    const onPop = () => act({ type: "revisit", nodeId: window.location.hash.slice(1) || chapter.entry });
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [act, chapter.entry]);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [node.id, run]);

  const onOpenPassages = useCallback((ids: string[]) => ids.forEach((passageId) => act({ type: "open-passage", passageId })), [act]);
  const solved = !!node.challenge && progress.solved.includes(node.challenge.id);
  const index = progress.visited.indexOf(node.id);
  const previous = index > 0 ? progress.visited[index - 1] : null;
  const closed = choices.find((c) => !c.open);
  const guess = chapter.nodes.flatMap((n) => n.choices).find((c) => c.remember === "first-guess" && c.id === progress.remembered["first-guess"]);

  return (
    <EvidenceProvider bundle={bundle} onOpenPassages={onOpenPassages}>
      <div className="story">
        <header className="story-head">
          <h1 lang="en">{chapter.title}</h1>
          <div className="story-progress">
            <progress max={chapter.nodes.length} value={progress.visited.length} aria-label={fill(t.story.progress, { n: progress.visited.length, total: chapter.nodes.length })} />
            <span>{fill(t.story.progress, { n: progress.visited.length, total: chapter.nodes.length })}</span>
          </div>
        </header>
        <noscript><p className="notice">{t.story.noScript} <a href={`${basePath}/${locale}/journey/${chapter.id}/text`}>{t.journey.textVersion}</a></p></noscript>
        {hydrated && !touched && restored.status === "ok" && progress.visited.length > 1 && (
          <p className="notice" role="status">{t.story.resumed} <button type="button" className="button quiet" onClick={() => { go({ type: "restart" }); setRun(run + 1); }}>{t.story.restart}</button></p>
        )}
        {restored.status === "outdated" && <p className="notice" role="status">{t.story.outdated}</p>}

        <article className="scene" key={`${node.id}-${run}`}>
          <figure>
            <SceneArt scene={node.scene} alt={node.sceneAlt} island={map.island} />
            <figcaption>{t.story.illustration}</figcaption>
          </figure>
          <div className="scene-text">
            <h2 ref={heading} tabIndex={-1} lang="en">{node.title}</h2>
            <Blocks blocks={node.blocks} />
            {node.id === chapter.entry && (
              <div className="briefing">
                <h3>{t.journey.objectives}</h3>
                <ul lang="en">{chapter.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
              </div>
            )}
          </div>
          {(node.panel || node.challenge || node.after.length > 0) && (
            <div className="scene-work">
              {node.panel && <PanelView panel={node.panel} map={map} />}
              {node.after.length > 0 && <div className="after"><Blocks blocks={node.after} /></div>}
              {node.challenge && <Challenge challenge={node.challenge} solved={solved} onAnswer={(correct) => { setTouched(true); act({ type: "answer", correct }); }} />}
            </div>
          )}
          {node.terminal && (
            <div className="scene-work">
              {guess && <p>{fill(t.story.firstGuess, { guess: guess.label })}</p>}
              <h3>{t.story.takeaways}</h3>
              <div className="takeaways">
                {(["told", "known", "open"] as const).filter((k) => chapter.takeaways[k].length > 0).map((k) => (
                  <section key={k}><h4>{t.story[k]}</h4><Blocks blocks={chapter.takeaways[k]} /></section>
                ))}
              </div>
              <h3>{t.story.badges}</h3>
              <ul className="badges">
                {badges.filter((b) => b !== "timeline-navigator" || chapter.nodes.some((n) => n.challenge?.kind === "timeline")).map((b) => {
                  const has = progress.earned.includes(b);
                  return <li key={b} data-earned={has}><strong>{t.badges[b].name}</strong> <span>{t.badges[b].how}</span> <em>{has ? t.story.earned : t.story.notEarned}</em></li>;
                })}
              </ul>
              {!next && <p>{t.journey.nextSoon}</p>}
              <div className="actions">
                {next && <Link className="button" href={`/${locale}/journey/${next.id}`}>{t.journey.next}: <span lang="en">{next.title}</span></Link>}
                {chapter.relatedArticle && <Link className="button quiet" href={`/${locale}/library/${chapter.relatedArticle}`}>{t.story.readArticle}</Link>}
                <Link className="button quiet" href={`/${locale}/journey`}>{t.journey.all}</Link>
                <Link className="button quiet" href={`/${locale}/evidence`}>{t.story.seeSources}</Link>
                <button type="button" className="button quiet" onClick={() => { go({ type: "restart" }); setRun(run + 1); }}>{t.story.replay}</button>
              </div>
            </div>
          )}
          {!node.terminal && (
            <div className="choices">
              {choices.map(({ choice, open }) => (
                <button key={choice.id} type="button" className="button choice" disabled={!open} onClick={() => go({ type: "choose", choiceId: choice.id })}><span lang="en">{choice.label}</span></button>
              ))}
              {closed && <p className="hint">{node.challenge && !solved ? t.story.answerFirst : t.story.readBoth}</p>}
            </div>
          )}
        </article>

        <nav className="story-foot" aria-label={t.story.trail}>
          {previous && <button type="button" className="button quiet" onClick={() => go({ type: "revisit", nodeId: previous })}>{t.story.back}</button>}
          <details>
            <summary>{t.story.trail}</summary>
            <ol>
              {progress.visited.map((id) => (
                <li key={id}><button type="button" className="link" aria-current={id === node.id ? "step" : undefined} onClick={() => go({ type: "revisit", nodeId: id })}><span lang="en">{findNode(chapter, id).title}</span></button></li>
              ))}
            </ol>
          </details>
          <Link href={`/${locale}/notebook`}>{t.nav.notebook}</Link>
          <Link href={`/${locale}/journey/${chapter.id}/text`}>{t.journey.textVersion}</Link>
        </nav>
      </div>
    </EvidenceProvider>
  );
}
