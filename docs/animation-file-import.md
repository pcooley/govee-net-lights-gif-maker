# Animation JSON file import

Choose **Create with AI → Choose animation JSON file**, or drop one file onto
that box. Pasting JSON remains available. Both paths use `loadPromptArt`, the
same validation errors, and the same check/review/append/replace/undo workflow.
A checked response now has a playable preview before importing. Checking or
playing it does not change the timeline.

## Accepted data and limits

Accept unversioned v1 animation JSON (`palette`, `background`, `frames`), existing
v1 still-image JSON, named v1, and compact v2 with either the preview or canonical header from #98. File extension
and MIME type are chooser hints; valid JSON content is required regardless of
filename. Unicode names are supported and displayed as text. There is no code
execution. JSON must be complete; surrounding standalone JSON fences accepted by
the existing paste parser remain supported.

Pasted input and files share a 4 MB outer UTF-8 input limit; compact payloads additionally retain their 256 KiB renderer limit. File byte size
is checked before reading; decoded text is checked again by the shared parser.
Literal animation files accept at most 65,536 runs, 1,000,000 run pixels
and 240,000 expanded display pixels. Share links retain their separate smaller
transport limits. Compact data also uses
its existing sprite/track/work limits. Playback is 2–120 frames, or one supported
still image. Invalid data, multiple dropped files, empty files, oversized files
and read errors never change the current timeline. Cancelled selection preserves
an existing review. Selecting the same file again works. Typing a newer response
or switching projects/models invalidates an outstanding read.

## Display and speed

Files contain animation data only. The selected model determines dimensions;
coordinates alone cannot reliably identify a model. Select the intended display
before choosing the file. The review names that model and dimensions. There is
no automatic model switch or inference of missing metadata.

Speed follows the existing paste workflow. Append keeps the timeline's current
FPS. Replace uses the copied story prompt's FPS only when the incoming frame
count matches that request; otherwise it keeps the current timeline FPS. The
review shows each operation's result and duration. Response preview plays the
incoming animation at the displayed replacement speed; it explains when append
would use a different speed. Changing speed stops a playing response preview
if its resolved speed changes.

No new metadata envelope is accepted. A `{model,fps,frameCount,animation}` wrapper
is rejected with instructions to select the matching display/speed and import
its `animation` object. Saved project backups are detected separately and direct
users to **Recent projects → Import project JSON**, which retains its own model,
settings and backup formats. Animation interchange versions are independent of
saved-project versions.

## Optional AI delivery instructions

Under **Advanced story settings → Technical settings → AI reply delivery**, select
**JSON file (if supported)**. The prompt asks for `animation.json` and a real
file-download link. If the chat cannot create files, it asks for the complete
fenced JSON instead. It never asks the model to invent a download URL. This works
with the automatically selected current animation format and preserves the same story
plan, frame count, FPS, dimensions and palette constraints. Still-image prompts
retain their existing copyable-JSON behavior. No external chat is launched.

## Manual review

1. Use a chat client with file generation to create a non-sensitive animation
   using the generated file-delivery prompt. Download its actual JSON file.
2. Select the intended model in Studio. Choose or drop the file. Compare the
   preview, frame count, speed and duration to the request before applying it.
3. Append or replace, undo, reload, back up/reopen the project, then export GIF.
4. Repeat with copyable JSON to verify the fallback. Test a client without file
   creation, cancellation, repeated selection, an invalid file, and a project
   backup selected in the animation picker.

CI uses deterministic files and mocks, never live chat accounts. Live chat file
creation and physical Govee Home playback require separate manual verification.
PR #136 supplies the compact renderer; merge it before the #134 PR so reviewers
can see only the file-import changes against main.
