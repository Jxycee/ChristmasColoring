# Hearth & Hue iPad test kit

Use only the four supplied synthetic PNGs. Look for Hearth & Hue and the Lantern Sample Studio label. Stay signed out.

## Open the kit

Unzip on the iPad. Use a local static HTTP server on the iPad with the website folder as its document root, bound to 127.0.0.1 on port 4214. Keep the server running while using Safari. Open http://127.0.0.1:4214/ in Safari. Opening index.html in Files or serving from the PC's network address will not work. The origin check protects other local saves. No public deployment or Firebase configuration is needed.

## Device checks

Record the model, iPadOS version, Apple Pencil model, screen orientation and Safari or Home Screen mode. Mark each row pass, fail or untested.

- [ ] Open Comfort. Change Left-Handed Studio and Calm Motion. Reopen and verify persistence.
- [ ] Choose Custom Art, Bold Cartoony and Portraits. Upload Portrait.png from Files. Compare Original and Line Art. Check both eyes, cheeks and mouth. Rotate and start coloring.
- [ ] Repeat with Bear.png and Pets & Fur. Try Fine and Bold. Compare the muzzle, ears and fur. Check Flower.png and House.png with the regular presets.
- [ ] At Fit, check that all four page corners clear the brush controls. Scroll to Clear. Cancel it. Select a brush by tapping its stroke preview.
- [ ] Use real Pencil pressure, tilt, palm contact, pinch and two-finger pan. Check Stay in Lines and then Freehand. Try animated snow and watercolor. Watch for gaps, lag or unintended marks.
- [ ] Try Quick tour and select Gentle Rain. Move the volume slider, then choose Sound Off.
- [ ] In Brush Studio, choose a pencil and check Recently used. Toggle Focus Mode and Show Tools. Add Drifting Snowfall in Freehand. In Finish, try the four-second loop export and check for motion in the saved video. Record whether this device offers MP4 or WebM.
- [ ] In Saved Projects, mark the drawing finished and filter Finished artwork. Download Editable file. Use Vault > Restore from Backup with that JSON in the same guest profile. Check that both the original and recovered copy remain available. Verify paint, snowfall and Undo in the copy.
- [ ] Name the drawing. Immediately use Safari Back. Reopen it from Saved Projects, undo and redo, then export PNG. Compare with the drawing.
- [ ] From Home, tap the gold picture button on Freehand Books. Pick your saved drawing. Rotate, reload and check the title and cover. Set a separate cover for Cozy Winter, then restore the original on the main book and check that Cozy Winter keeps its cover.
- [ ] Color part of Two Panels and Mystery #01. Check Saved Projects for all three modes. Open the puzzle links again after reloading.
- [ ] Save Cozy Winter offline in Library and Color by Number. Verify Ready offline. After a controlled reload stop the local server, reopen both packs and resume work. Restart the server for subsequent tests.
- [ ] After ten minutes of drawing and switching apps, check temperature, pauses and whether Safari reloads. Include the last action and a synthetic screenshot for any failure.

Do not clear Safari data to reset this test. Existing personal artwork is outside this kit.
