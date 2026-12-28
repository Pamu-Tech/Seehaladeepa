import type { Article, Block, Chapter, StoryNode } from "./schema";
import { compareDates } from "../dates";

export function nodeClaimIds(node: StoryNode): string[] {
  const fromBlocks = (blocks: Block[]) => blocks.flatMap((b) => (b.kind === "fact" ? b.claimIds : []));
  const ids = [...fromBlocks(node.blocks), ...fromBlocks(node.after)];
  const p = node.panel;
  if (p?.kind === "hotspots") ids.push(...p.spots.flatMap((s) => fromBlocks(s.blocks)));
  if (p?.kind === "comparison") ids.push(...p.rows.flatMap((r) => r.claimIds));
  if (p?.kind === "case-file") ids.push(...p.items.flatMap((i) => i.claimIds));
  if (node.challenge?.kind === "single") ids.push(...node.challenge.options.flatMap((o) => o.claimIds));
  if (node.challenge?.kind === "timeline") ids.push(...node.challenge.items.flatMap((i) => i.claimIds));
  return ids;
}

export function chapterClaimIds(chapter: Chapter): string[] {
  const t = chapter.takeaways;
  const takeaways = [...t.told, ...t.known, ...t.open].flatMap((b) => (b.kind === "fact" ? b.claimIds : []));
  return [...new Set([...chapter.nodes.flatMap(nodeClaimIds), ...takeaways])];
}

export function articleClaimIds(article: Article): string[] {
  return [...new Set(article.sections.flatMap((s) => s.blocks).flatMap((b) => (b.kind === "fact" ? b.claimIds : [])))];
}

/** Problems that would strand a visitor or break a citation. Empty means the graph is safe to play. */
export function chapterErrors(chapter: Chapter, knownClaims: Set<string>): string[] {
  const errors: string[] = [];
  const nodes = new Map<string, StoryNode>();
  const challenges = new Set<string>();
  for (const n of chapter.nodes) {
    if (nodes.has(n.id)) errors.push(`Duplicate scene "${n.id}"`);
    nodes.set(n.id, n);
    const seen = new Set<string>();
    for (const c of n.choices) {
      if (seen.has(c.id)) errors.push(`Duplicate choice "${c.id}" in "${n.id}"`);
      seen.add(c.id);
    }
    if (n.challenge) {
      if (challenges.has(n.challenge.id)) errors.push(`Duplicate challenge "${n.challenge.id}"`);
      challenges.add(n.challenge.id);
      if (n.challenge.kind === "single" && n.challenge.options.filter((o) => o.correct).length !== 1)
        errors.push(`Challenge "${n.challenge.id}" needs exactly one correct answer`);
      if (n.challenge.kind === "timeline") {
        const items = n.challenge.items;
        if (items.some((i) => i.date.kind === "unknown"))
          errors.push(`Challenge "${n.challenge.id}" asks visitors to place an undated item`);
        if (!items.some((a) => items.some((b) => compareDates(a.date, b.date) !== 0)))
          errors.push(`Challenge "${n.challenge.id}" has no order that can be checked`);
      }
    }
  }
  if (!nodes.has(chapter.entry)) errors.push(`Entry scene "${chapter.entry}" does not exist`);
  if (!chapter.nodes.some((n) => n.terminal)) errors.push("The chapter has no ending");
  for (const n of chapter.nodes)
    for (const c of n.choices)
      for (const ref of [c.target, ...c.requiresVisited])
        if (!nodes.has(ref)) errors.push(`Choice "${c.id}" in "${n.id}" points to unknown scene "${ref}"`);
  for (const id of chapterClaimIds(chapter)) if (!knownClaims.has(id)) errors.push(`Unknown claim "${id}"`);
  if (errors.length) return errors;

  // Walk every state a visitor can be in (scene + scenes visited), assuming challenges can be retried until solved.
  const order = chapter.nodes.map((n) => n.id);
  type State = { at: string; visited: string[] };
  const key = (s: State) => `${s.at}|${s.visited.join(",")}`;
  const start: State = { at: chapter.entry, visited: [chapter.entry] };
  const states = new Map([[key(start), start]]);
  const parents = new Map<string, Set<string>>();
  const queue = [start];
  while (queue.length) {
    const s = queue.shift()!;
    for (const c of nodes.get(s.at)!.choices) {
      if (c.hideWhenTargetVisited && s.visited.includes(c.target)) continue;
      if (!c.requiresVisited.every((r) => s.visited.includes(r))) continue;
      const visited = order.filter((id) => id === c.target || s.visited.includes(id));
      const next = { at: c.target, visited };
      const k = key(next);
      if (!parents.has(k)) parents.set(k, new Set());
      parents.get(k)!.add(key(s));
      if (!states.has(k)) {
        states.set(k, next);
        queue.push(next);
      }
    }
  }
  const reached = new Set([...states.values()].map((s) => s.at));
  for (const id of order) if (!reached.has(id)) errors.push(`Scene "${id}" can never be reached`);

  const canFinish = new Set<string>();
  const back = [...states].filter(([, s]) => nodes.get(s.at)!.terminal).map(([k]) => k);
  while (back.length) {
    const k = back.pop()!;
    if (canFinish.has(k)) continue;
    canFinish.add(k);
    back.push(...(parents.get(k) ?? []));
  }
  const stuck = new Set([...states].filter(([k]) => !canFinish.has(k)).map(([, s]) => s.at));
  for (const id of stuck) errors.push(`A visitor can get stuck at "${id}" with no way to the ending`);

  // A loop made only of always-open choices would let the story go round for ever.
  const colour = new Map<string, "open" | "done">();
  const loops = (id: string): boolean => {
    if (colour.get(id) === "open") return true;
    if (colour.get(id) === "done") return false;
    colour.set(id, "open");
    const found = nodes.get(id)!.choices.some((c) => !c.hideWhenTargetVisited && loops(c.target));
    colour.set(id, "done");
    return found;
  };
  if (order.some(loops)) errors.push("The scenes form an endless loop");
  return errors;
}
