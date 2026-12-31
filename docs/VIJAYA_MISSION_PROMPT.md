# Seehaladeepa: king-by-king campaign, starting with Vijaya
Instructions for Claude Code. These replace earlier mission-order instructions in docs/.

## 0. Before you start
- Read CLAUDE.md, docs/, docs/DECISIONS.md, docs/PLAN.md and the current game code. Reuse the existing Three.js runtime. Do not start a new engine.
- Check `git status` and the branches. Work on `feature/mission-vijaya`, created from an up-to-date `dev`. If it exists, continue on it. Keep uncommitted work safe.
- Commit under my own Git name and email. Do not mention Claude or AI in commits, pull requests or branch names. Never push `import/3d-game`.
- Do not deploy, merge, or use a paid service without my yes.
- Record these decisions in docs/DECISIONS.md and update docs/PLAN.md.

## 1. What I want
A beautiful 3D story game for children (design for ages 8 to 14) where **the player IS the king**. Each king has a chapter of short missions based on the ancient books. Every place has Sinhala voice narration with English captions. Short cinematic scenes with sky-view cameras join the missions into one complete story.

Flow: title screen > Archive Room > "Let's go to the past" time-travel scene > Vijaya missions 1 to 5 > ending > next king.

- **Archive Room:** keep it as the only opening room. Collecting documents there is enough of a tutorial.
- **Fa-Hien Lena cave:** remove it from the campaign, menus and unlock rules. Keep its files in the repo, unused.

## 2. History rules
Use these books, and give the exact chapter and verse from a checked edition:

| Book | Use |
|---|---|
| Dipavamsa, ch. IX | Vijaya's exile, voyage, landing, towns, 38-year reign, message to Sumitta. It does NOT mention Kuveni. |
| Mahavamsa, ch. VI-VIII | The main story, including Kuveni |
| Vamsatthappakasini (commentary on the Mahavamsa) | Explains the `surunga` in Mahavamsa 7.15 as a `bhumighara`, an underground chamber. This is the basis for our underground place. |
| Sihalavatthu | Our register found no Vijaya story in it. Introduce it in the room, but never cite it for Vijaya. Use it for later kings where a story fits. |

- Do not change recorded events. Player choices change how a task is done, never the outcome.
- Mark each scene and line in the data as `source`, `simplified` or `invented`. Conversations are invented unless a book gives them.
- These books were written centuries after Vijaya. Say "the Mahavamsa tells us", not "this is proven".
- Do not invent verse numbers, dates, quotes or an exact landing site. Mark anything you cannot check as `needs-review`.
- Do not hide hard facts. Tell them gently: no blood, no bodies, no graphic killing.
- Show the Yakkhas as people with their own homes and dignity, not monsters. Draw no conclusion about modern communities.

## 3. Archive Room
A warm, magical old library: palm-leaf manuscripts, oil lamps, floating dust, a large map of the island and a glowing "time door".
1. A friendly guide welcomes the player and teaches moving, looking and picking up.
2. The player collects four books. Each opens a beautiful card: what it is, roughly when it was written, what it tells us about Vijaya, and what it does not.
3. The four books light up the map. The guide says "Let's go to the past", and the time door opens.
4. Time-travel scene, 20 to 30 seconds: pages become waves, the camera flies through clouds and over the sea, and finds Vijaya's ship.

After the first time, the player can skip the room.

## 4. Vijaya's missions (the player is Vijaya)
Each mission takes about 5 to 8 minutes: opening scene, playing, key moment, closing scene, "What the books say" card, save, next mission.

**Mission 1: The Landing**
- Scene: Vijaya and his followers were sent away by his father, King Sihabahu, because of their bad behaviour. Do not hide this. His story is also about changing.
- Play: steer the ship through a storm, reach the shore, help the tired men, find water and materials, make camp.
- Key moments: hands reddened by the earth give the name Tambapanni. A holy man (the god Uppalavanna in the Mahavamsa) sprinkles water and ties a protective thread on their wrists.
- End: a dog appears. One man follows it, although Vijaya warned him not to.

**Mission 2: The Missing Friends**
- Play: the men disappear one by one. Follow footprints, dropped items and the dog's trail to a pond. Footprints go in, but none come out.
- Meet Kuveni, spinning thread under a tree.
- Find the hidden entrance to the underground chamber. Explore it with a lamp: thread puzzles, moving stones, echoing voices. No jump scares.
- Key moment: Vijaya confronts Kuveni, she gives her word, and the men are freed. In the book he threatens her with a noose and a sword. Simplify this for children, mark it `simplified`, and say so on the source card.
- End: every friend comes up into the light, and they share a meal.

**Mission 3: Kuveni's Alliance**
- Vijaya and Kuveni join together. She tells him about the Yakkha city Sirisavatthu, where a wedding is being held.
- Play: a night journey with Kuveni as companion. Follow her sound signals, hide, find the way, and choose where the men stand.
- Key moment: the Mahavamsa says Vijaya attacked, killed many Yakkhas and took power with her help. Show this with shadows, drums, torches and camera movement. The narrator says honestly that many lost their lives. Give no points for killing.
- End: Vijaya gains power. Kuveni looks back at her city.

**Mission 4: Building a Kingdom**
- Play: help found settlements: Tambapanni, Anuradhagama, Upatissagama, Ujjeni, Uruvela and Vijita. Choose places with water, soil and shade, then watch each one grow. Say on screen that the building layout is imagined.
- Compare the Dipavamsa and Mahavamsa on who founded which town.
- Story: ministers ask for a royal queen, and envoys go to Madhura in the Pandu country. Kuveni is sent away. The narrator says gently that she was later killed, and that the Mahavamsa says her two children fled to Sumanakuta. Do not show the death. Let the player feel that this was unfair and sad.
- End: Vijaya's consecration.

**Mission 5: The King's Last Message**
- Play: an older Vijaya walks through his kingdom, meets people from earlier missions and remembers key moments.
- The good part: the Mahavamsa says he gave up his old bad ways and ruled in peace for 38 years.
- Key moment: with no heir to follow him, he sends a message to his brother Sumitta in Sihapura. The player carries out the sending of the letter.
- End: a peaceful farewell at sunset. The narrator says the king died, without a death scene. The camera rises over the island, the Vijaya page completes, and Panduvasudeva's page begins to glow.

## 5. King line-up
Build only Vijaya now. Show the others as beautiful "Coming soon" cards. Before building each king, check the order and the story in the sources.

| Order | King | Mission idea | Start with |
|---|---|---|---|
| 1 | Vijaya | Five missions above | Dipavamsa IX, Mahavamsa VI-VIII |
| 2 | Panduvasudeva | The voyage and the new royal family | Dipavamsa, Mahavamsa VIII |
| 3 | Pandukabhaya | The hidden prince and his city | Dipavamsa, Mahavamsa IX-X |
| 4 | Mutasiva | The royal garden | Dipavamsa, Mahavamsa XI |
| 5 | Devanampiyatissa | Meeting Mahinda at Mihintale | Dipavamsa, Mahavamsa XI-XX |
| 6 | Elara | The bell of justice | Mahavamsa XXI |
| 7 | Dutugemunu, with Kavantissa | The prince, the elephant and the great stupa | Mahavamsa XXII-XXXII, Sihalavatthu |
| 8 | Saddhatissa | The generous king | Mahavamsa XXXIII, Sihalavatthu |
| 9 | Valagamba | Lost throne, return, and written teachings | Dipavamsa, Mahavamsa XXXIII |
| 10 | Mahasena | The great tanks | Dipavamsa, Mahavamsa XXXVII |
| 11 | Dhatusena and Kashyapa | Kala Wewa and Sigiriya | Culavamsa, archaeology |
| 12 | Vijayabahu I | Freeing and reuniting the kingdom | Culavamsa, inscriptions |
| 13 | Parakramabahu I | Not one drop wasted | Culavamsa, inscriptions |
| 14 | Nissanka Malla | The king who wrote in stone | Culavamsa, inscriptions |
| 15+ | Later kingdoms, including Jaffna, Kotte, Sitawaka and Kandy | Plan later | Suitable sources for each |

The first three books do not cover the later kings, so use the Culavamsa, inscriptions and archaeology there. Present Elara with respect, as the Mahavamsa praises his justice.

## 6. Story scenes
- Make them in real time in the game engine, not as heavy video files.
- Each mission has an opening of 20 to 40 seconds, one or two key moments of 10 to 20 seconds and a closing of 15 to 30 seconds.
- Use sky views, slow fly-overs, orbits, close-ups and smooth blends from the scene back to the player. A glowing line on the map shows journeys.
- Every scene can be paused, skipped and replayed from a "Story" menu. Skipping must still save progress. Offer reduced motion.

## 7. Sinhala voice, accent and English captions
- Every place, objective, discovery and scene has Sinhala narration. Captions are in English and on by default, with speaker names and adjustable size. Offer Sinhala captions too.
- **Accent:** natural Sri Lankan Sinhala. No foreign accent, no word-by-word reading, no exaggerated acting.

| Voice | Style |
|---|---|
| Narrator | Warm storyteller, like a grandparent telling a bedtime story. Clear, slow, simple. |
| Guide | Cheerful, curious, friendly to children |
| Vijaya | Young and confident at first, calmer and deeper in Mission 5 |
| Kuveni | Calm, intelligent and strong, never a "witch" voice |
| Followers | Everyday spoken Sinhala, with light humour |

- Real voice actors are the best final choice. For drafts, compare sample lines from Azure `si-LK-SameeraNeural` (male) and `si-LK-ThiliniNeural` (female), and any other service that officially supports Sinhala. Check price and usage rights, and ask me before using a paid one. Two stock voices may not suit five characters, so tell me honestly how they sound.
- Generate audio files ahead of time. Do not call a voice service during play or put keys in the browser. Until audio is approved, show captions and mark the voice as missing. Never use wordless sounds as if they were narration.
- Keep a pronunciation list: Vijaya, Kuveni, Tambapanni, Sirisavatthu, Uppalavanna, Sumitta, Sihapura, Anuradhagama.
- Lower the music while someone speaks. Use original or properly licensed Sri Lankan-style drums and flute, sea, birds, night insects and cave echoes.

### Starter script (draft, for my review)
| Where | Speaker | Sinhala | English caption |
|---|---|---|---|
| Room | Guide | ආයුබෝවන්! මේ අපේ ඉතිහාස කාමරය. මේ පොත් ඇතුළේ රජවරුන්ගේ කතා හැංගිලා තියෙනවා. | Welcome! This is our history room. The stories of kings are hidden inside these books. |
| Room | Guide | මේ පොත් ලියලා තියෙන්නේ විජය කුමාරයාගේ කාලෙට අවුරුදු සිය ගණනකට පස්සේ. ඒ නිසා අපි කතාව අහලා, පොත් සසඳලා බලමු. | These books were written hundreds of years after Prince Vijaya's time. So let's hear the story and compare the books. |
| Time door | Guide | ලෑස්තිද? එහෙනම් යමු අතීතයට! | Ready? Then let's go to the past! |
| M1 opening | Narrator | එදා මහ මුහුද මැද නැවක් තනි වෙලා තිබුණා. ඒ නැවේ හිටියේ රටින් පිටුවහල් කරපු කුමාරයෙක්. ඔහුගේ නම විජය. | Long ago, a ship was alone on the great sea. On it was a prince sent away from his country. His name was Vijaya. |
| M1 landing | Follower | කුමාරයාණෙනි, අන්න ගොඩබිම පේනවා! | My prince, look! Land! |
| M1 end | Vijaya | ඔය බල්ලා පස්සේ යන්න එපා! | Don't follow that dog! |
| M2 pond | Vijaya | අඩි පාරවල් වතුර ළඟට යනවා. ඒත් ආපහු ආපු එකක්වත් නෑ. | The footprints go to the water. But none come back. |
| M2 underground | Follower | කුමාරයාණෙනි! අපි මෙතන! පොළොව යට! | My prince! We are here! Under the ground! |
| M2 key moment | Vijaya | මගේ පිරිස මට ආපහු දෙන්න. | Give me back my people. |
| M2 key moment | Kuveni | මම පොරොන්දු වෙනවා. ඔබේ පිරිස නිදහස් කරන්නම්. | I give you my word. I will free your people. |
| M3 night | Kuveni | මගේ හඬ අහගෙන එන්න. පරිස්සමෙන්. | Follow my voice. Carefully. |
| M3 end | Narrator | විජයට බලය ලැබුණා. ඒත් එදා රෑ බොහෝ අයට ජීවිත අහිමි වුණා. | Vijaya gained power. But many people lost their lives that night. |
| M4 Kuveni leaves | Narrator | විජයට උදව් කරපු කුවේණියට යන්න සිද්ධ වුණා. මේක කතාවේ දුක්බරම කොටසක්. | Kuveni, who had helped Vijaya, had to leave. This is one of the saddest parts of the story. |
| M5 letter | Vijaya | මට දැන් වයසයි. මේ රට බලාගන්න කෙනෙක් ඕනේ. මගේ සහෝදරයාට පණිවිඩයක් යවන්න. | I am old now. Someone must care for this land. Send a message to my brother. |
| Ending | Narrator | වැරදි කරපු කුමාරයෙක්, සාමයෙන් රට පාලනය කරපු රජෙක් වුණා කියලා මහාවංශය කියනවා. | The Mahavamsa says that a prince who did wrong became a king who ruled in peace. |

Write the complete script in the same style. Use short, spoken sentences a 10-year-old understands. I will review the Sinhala before final recording.

## 8. 3D look and animation
- Style: a warm, colourful animated-film look with soft light, rounded shapes, expressive faces and rich nature. No grey boxes or plain capsules in finished scenes.
- **Characters:** Vijaya young and old, Kuveni, guide, holy man, five or more follower variations, Yakkha people, ministers and Sumitta's messenger. Rigged, with idle, walk, run, talk, pick up, point, sit, celebrate and sad animations, blinking and simple mouth movement.
- **Places:** library, ship and stormy sea, beach with red earth, forest, pond, underground chamber, Sirisavatthu at night, growing settlements, royal hall.
- **Objects:** palm-leaf books, lamps, ropes, clay pots, spinning tools, lotus, tents, boats, drums, torches, royal letter. Add the dog, birds, fish, butterflies and fireflies.
- **Effects:** water, moving leaves, sun rays, mist, lamp light, soft shadows, footprints and gentle sparkles on things to discover.
- Clothes, faces and buildings are artistic reconstructions. Avoid clothes and monuments from much later periods, and label reconstructions in the notebook.
- Make models in Blender, or use models whose licence allows a public web game. Record source, author and licence for each. If you cannot make a good enough model, tell me what is needed. Do not call a placeholder finished.
- Keep it smooth: compressed glTF models and textures, simpler distant models, instanced plants, each mission loaded separately, and Low, Medium and High quality. Follow the budgets in docs/04 and report real measurements.

## 9. Screens and controls
- One design for all screens: palm-leaf, deep blue, warm gold and sandstone, large readable text, rounded buttons, simple icons, soft open and close animations and small sounds.
- Build or redesign: title, king map, mission briefing, objective pop-up, item-found pop-up, book card, dialogue, hint, pause, settings, mission complete, saved message and "Coming soon".
- Show one pop-up at a time. Pop-ups pause movement, release the mouse, close with a button or Esc, and never cover important action.
- Mouse turns the player and camera together, with a saved sensitivity slider and invert option. WASD moves. Provide keyboard turning.
- Offer a hint after a child has been stuck for a while. No timers, no harsh "game over", unlimited retries.

## 10. Saving in the browser
- Save automatically on this device with a versioned save: finished missions, checkpoint, collected books and items, seen scenes and settings. No account needed.
- Title screen shows Continue, New Game and Choose Mission. Finished missions stay finished after closing the browser and can be replayed without losing progress.
- Reset asks for confirmation. Handle old, damaged or blocked saves without crashing, and tell the player if saving is not possible.

## 11. Work order
1. Inspect the project. Show me a short plan, the full script for the room and Mission 1, and what models and voices you need. **Wait for my yes.**
2. Room, time-travel scene, campaign map, saving and new screen design.
3. Mission 1 to finished quality. **Stop so I can play it and approve the look, voice and controls.**
4. Missions 2 to 5, one at a time. Show me each before starting the next.
5. Play the whole Vijaya chapter from start to finish and fix problems.

A mission is done only when it can be finished from start to end, its scenes, captions and saving work, its sources are listed, tests and build pass, and you have played it in a real browser. After each step, update PROGRESS.md and tell me what works, what is still a placeholder and what needs my review.
