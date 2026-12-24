# Reference kit for the school platform

This kit shows exactly what the finished app must look like. Use it together with the Gemini Build Pack.

## Contents
- desktop/ and mobile/: screenshots of every key screen (numbered). These are the visual targets.
- report-cards/template-1..5.png: the five report card designs at full size.
- report-card-reference.html: the report card markup and CSS (A4 portrait). Copy the structure and measurements.
- design-tokens.json: colors, fonts, radii, grade tints.
- school-app-prototype.html: the clickable prototype. It shows behavior and copy. Its code is messy: do not copy its structure.

## How to use it
1. Build each screen to match the screenshot at the same width (1280 px desktop, 390 px phone).
2. After building a screen, take your own screenshot and compare it with the target. Fix differences in spacing, colors, fonts, radii and text before moving on.
3. For report cards, reuse the markup in report-card-reference.html and the five designs: they are the same markup with different CSS variables (see the .rx root and its modifier classes).
4. Sample names, marks and amounts are fictional. Never ship them.
5. If something in a screenshot conflicts with the Build Pack text, the Build Pack and its addenda win. Ask when unsure.
