# Architecture

```
content/fixtures/*.json
        │  parsed and checked once, at build time (content/index.ts)
        ▼
domain/  dates · evidence · story · campaign · search     no React, no network
        ▼
app/[locale]/…  static pages, readable without JavaScript
        ▼
components/  the parts that respond to a visitor
        ▼
localStorage  progress and notebook, on the visitor's device only
```

## Evidence
`source → passage → claim`. A passage records where in a source something is said, in our own words. A claim states one thing, carries an assessment and its limits, and links to passages that support, contradict, add context to or only mention it. Story and article text cites claims, never sources directly.

Two checks protect this:
- `evidenceErrors` finds broken links. Any error stops the build.
- `publicationBlockers` lists why a claim may not be published. M2's publish action must call it.

## Story engine
A chapter is a graph of scenes. `chapterErrors` walks every state a visitor can be in and fails the build if a scene cannot be reached, a visitor can get stuck, or the story can loop for ever. `reduce(chapter, progress, action)` is a pure function, so the whole game can be tested without a browser. Saved progress holds the chapter version. Progress from another version is not reused.

## Dates
Signed years with no year zero. Radiocarbon dates stay as ranges "before present". Dates that overlap have no claimed order, so the timeline question accepts either.

## Keeping it light
- Every page is a static file. Hosting needs no server work per visit.
- Each page carries only the evidence it cites.
- Fonts are cut down to the characters used, and each language loads only its own.
- Links load the next page when someone points at or touches them, not before.
- Pictures are small inline drawings. There is no game engine or map service.
