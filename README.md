# Rise and fall of empires

An animated world map from 3400 BC to 2024. Every state is on it, and 169 great powers are highlighted from their founding to the end of their power, brightest at their peak.

**[Open the map](https://jdhaggan7-source.github.io/empires/)**

![The map in 1300](preview.png)

## What you can do

- Press play, drag the timeline, or type a year such as `323 BC`.
- Select a power for its dates, peak, summary, sources and how certain its borders are.
- Take one of six guided tours: the first empires, Persia to Rome, Rome, the Mongols and the two World Wars. Each has a quick and a detailed version, a list of stops, and can be read aloud by your browser.
- Select a gold mark on the timeline to read about one of 69 turning points.
- See how a power ended and who came before and after it, and move from one to the next.
- Search for any state, and filter the powers by type or region.
- Draw and name your own region to focus the map, the list and the timeline on it. Regions are kept in your browser and travel in shared links.
- Follow the link on any power, state or people to read about it on Wikipedia.
- Press **Copy link** to share the year and power you are looking at, for example [Mali in 1300](https://jdhaggan7-source.github.io/empires/#1300/mali).

Small but powerful states, such as Venice and Athens, have a glowing marker. Names in italics are peoples, not states.

## How sure is it?

- Borders before about 1500 are approximate. 21 powers have borders estimated by hand, because no published border data covers most of their span.
- Most dates before 500 BC are good to within decades at best.
- Where sources disagree about a date, the map says so and shows the other date as a dashed line on the timeline.
- `source_status` in `data/powers.csv` says whether each power was checked against a second source.

## Files

The page is plain HTML, CSS and JavaScript with no build step. To run it on your own computer, run `python3 -m http.server` in this folder and open `http://localhost:8000`.

| File | What it holds |
| --- | --- |
| `index.html`, `style.css`, `app.js` | The page |
| `extras.json` | Guided tours, turning points, how powers ended and who followed whom, with sources |
| `powers.json`, `names.json`, `spans.json`, `shapes.json`, `land.json` | The data the page loads, generated from the sources below |
| `data/powers.csv` | The 169 powers: dates, peaks, reasons, sources and certainty |
| `data/states_added.txt`, `data/states_fixes.txt` | States missing from the border data, and corrections to it |
| `data/corrections.txt` | Relabeled entries in the border data |
| `data/peoples.txt` | Peoples of land with no mapped state |
| `data/modern.txt`, `data/colonies.csv` | Dates of modern states and colonies, and which empire each colony belonged to |
| `data/disputes.txt` | Dates that sources disagree about |

The scripts that turn these files into the page's data are not included.

## Credits

- **Borders:** [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria) by the Seshat Global History Databank, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changed here: simplified, corrected in about 200 places, and extended with about 630 states and territories.
- **Coastlines, lakes and modern countries:** [Natural Earth](https://www.naturalearthdata.com/), public domain.
- **Sizes and dates of empires:** Rein Taagepera's published measurements and Jack Levy's list of great powers, among the sources linked from each power.
- **Cross-check:** [historical-basemaps](https://github.com/aourednik/historical-basemaps) was used to find missing states. None of its shapes are included.
- **Fonts:** Marcellus and Alegreya Sans, from Google Fonts. Peoples without borders are labelled in Avenir where the device has it (Macs, iPhones and iPads) and in Nunito Sans elsewhere.
