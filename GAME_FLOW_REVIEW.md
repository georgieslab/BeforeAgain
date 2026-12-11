# BEFORE AGAIN — Game flow and scene build-up

The opening gives BEFORE AGAIN a clear visual identity. The story needs an equally clear thread once the player presses Play. **Choose one detail from an imagined life, carry it through the rewind, and see what it becomes in the next life.** That gives the date, the three puzzles, and the final fragment a shared purpose.

## Current route

**Play → Birthdate → Days lived → Part the seam → Passing choice → Rewind → One word → Tune the echo → Reveal the fragment → What Remains or replay**

The three puzzles draw from the same three anchors. Losing the last anchor opens the one-use Last Anchor Bargain. A successful bargain restores one anchor. Losing that anchor leads to the Void.

## Where the journey loses its logic

- **The same choice gets two meanings.** On a clean crossing, the Oracle asks what you will “set down at the seam.” In the Question scene, it says you carried that very thing through the zero point. A rough crossing asks what you are still holding on to. Make Passing ask what to carry in both cases. A clean or rough crossing can change the Oracle’s reaction. [Passing and Question copy](shared/story.ts#L327)
- **The first choice pays off in the recap. It needs to pay off in the ending.** The key prompted memories of warm metal, a removed lock, and a chime. The hallway sent the Rewind in a different direction. With the same date and the word *Hope*, both paths produced *The wandering leaf* and the same next-life seed. **What Remains** could tell me which path I took. The fragment itself gave me no way to tell. [Rewind branches](shared/story.ts#L357) · [Demo fragment](shared/story.ts#L201) · [Live narrative input](server/narrative.mjs#L115)
- **The game changes the terms of reflection.** “Who have you been?” invites a personal answer. In the English demo, *Hope* earned “Suspended tone.” In the German demo, *Hoffnung* earned “Deep resonance.” The demo uses word length and a list of placeholders, and the grade changes how precisely the player has to tune. Let the word shape the geometry, sound, and fiction. Set difficulty through the puzzle or a player-controlled assist. [Demo verdict](shared/story.ts#L424) · [Tuning rules](src/HarmonicLockPuzzle.tsx#L95)

## Scene-by-scene direction

| Beat | What works | How to build it up |
| --- | --- | --- |
| **Start page** | The woven cocoon and the Play transition make the threshold feel like a place. | Give the player one promise before Play. “Carry one trace of an imagined life into the next.” Introduce the anchors when they first matter. Recheck the “10–15 min” estimate with first-time players. |
| **01 · Birth** | The birthdate and the rise to **Days lived** give the journey personal scale. | Clarify that the date measures the length of the passage and that the memories are fictional. Use **Measure the days** to submit the date, then **Part the seam** for the first puzzle. Give the player a short, safe first movement and explain that each failed attempt costs one anchor before the stakes take effect. |
| **02 · Passing** | The three concrete choices give the player something specific to care about. | Give the ending of the imagined life a short beat before presenting the choices. After selection, let the chosen detail linger on screen as the countdown begins. The player should understand what they are taking into the Rewind and why. |
| **03 · Rewind** | The falling count and the collapse to zero are the clearest dramatic sequence. The selected detail already shapes the sensory flashes. | Let the player read the goal and start the clock. Put one flash at a time near the core so the eye can follow both. Offer **Watch the rewind** as an explicit option with the same story beats and no skill result. At zero, let the detail fade and give it a brief moment of silence. |
| **04 · Question** | **Who have you been?** makes room for the player’s own meaning. The membrane responding to letters makes the word feel physical. | Bring the chosen detail into the prompt and ask a single question about the trace it leaves. Give the player an authored prompt immediately. One stable question makes the quiet feel intentional. |
| **05 · Echo** | Finding the beacon and holding it until the ring closes makes the word tangible. | Use the visible controls in the instruction. “Move the light into the ring. Hold until it closes.” Make the lock state readable with sound muted. When the ring closes, carry its light into the fragment so the player sees that tuning produced something. |
| **06 · Rebirth** | The fragment is a tactile reveal, and **In the next life** gives the ending room to open up. | Make the fragment easy to locate within the moving membrane. Let the recovered image echo the Passing choice, then show that quality in a different life. Give the two short pieces of prose space before presenting **What Remains** and replay. |
| **What Remains** | The constellation can show the player’s exact choice, word, and route. Pairing two traces gives the optional ending something to explore. | Open on the link between the carried detail, the word, and the next-life image. Bring in the wider constellation after that first read. Label authored and generated fiction by their actual source. The Memory and Horizon nodes currently use the Claude label even for demo readings. [Node labels](src/constellation.ts#L310) |

## One passage, from choice to payoff

1. **Passing.** “This imagined life is ending. Which detail will you carry?” The player chooses the key whose lock is gone.
2. **Rewind.** Warm metal in a pocket. The outline of an empty lock. A faint chime. At zero, the key’s outline disappears.
3. **Question.** “The key is gone. What did you carry through?” The player writes *Hope*.
4. **Echo.** The player steadies the word’s light. The same chime returns as the fragment comes into focus.
5. **Rebirth.** The fragment recalls someone who kept an old key long after its lock was removed. The next life opens with a child leaving the porch light on for someone who might still come home.

The selected detail, the Rewind’s final sensory image, and the player’s word give the ending enough context to feel specific. Author the first complete version in English and German so the full sequence works in demo mode. An Oracle response can add variation to that sequence.

## Flow fixes to make first

| Fix | Verified behavior | Completion check |
| --- | --- | --- |
| **Pause the Last Anchor Bargain** | During Rewind, I typed into the Bargain and waited. A fresh attempt ran behind the overlay and sent the game to the Void before I could submit. [Rewind retry](src/App.tsx#L751) · [Bargain dialog](src/App.tsx#L850) | The puzzle and anchor count stay frozen while the dialog is open. An accepted bargain restores one anchor and returns to an explicit retry. Declining or losing the restored anchor reaches the Void. |
| **Make Rewind resolve consistently** | A same-day date displayed zero, then jumped to ten. **Enter the quiet** can also leave the puzzle immediately and report full stability. [Final-ten countdown](src/CollapseOfTime.tsx#L161) · [Continue action](src/CollapseOfTime.tsx#L335) | Counts of 0, 1, 9, 10, and larger values only decrease or hold. Both the active and watch paths reach the same narrative moment at zero. Only the active path records a stability result. |
| **Commit to one Question prompt** | With the Question request delayed, I could submit a word before its riddle appeared. The evaluation received the generic heading in place of the incoming riddle. The Echo also waits for the evaluation before starting the final reading request. [Submission sequence](src/App.tsx#L478) | The displayed prompt and the submitted context always match. The player can start tuning promptly, and the final reading can prepare while they tune. Try the same path with requests delayed and offline. |

## Build order

1. **Fix the three flow breaks above.** Test a complete passage, a recovery with the last anchor, a deliberate Void, and a replay before expanding the writing.
2. **Build one complete key route.** Start with Passing and carry its chosen detail through Rewind, Question, and the fragment. Then give the hallway and name their own versions. With the same date and word, changing the Passing choice should produce a recognizably different fragment.
3. **Polish the scene handoffs.** Give Passing space for the choice, separate Rewind instructions from its timed action, and let the Echo’s light and sound motivate the fragment reveal. Check those cues with touch, keyboard, reduced motion, and muted sound. In the 390 × 844 German playthrough, the **What Remains** detail card covered the station buttons and intercepted taps. Stack the graph, controls, and detail card in a scrollable layout on narrow screens. [Epilogue layout](src/passage.css#L287)
4. **Run a first-time playtest.** Ask what they thought they were carrying, what an anchor did, and what they recognized in the ending. Use their time to the fragment to set the start-page estimate.

## Review context

Reviewed the production build in Chrome on 28 November 2026. The guided English demo reached **What Remains** in under a minute without reading pauses. The checks included a normal-motion desktop run, an alternate Passing choice, a German mobile run, and targeted tests for the same-day countdown, the Bargain, and a delayed Oracle response. Live Claude output was outside this review.
