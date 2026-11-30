# Visualizing Historic Olympic Trends (DSC 106 Final Project, Team 59)

Interactive D3 explorable of 120 years of Olympic history: who competes, and who wins the medals.

- Data: [120 years of Olympic history: athletes and results](https://www.kaggle.com/datasets/heesoo37/120-years-of-olympic-history-athletes-and-results)
  (mirrored by its author at github.com/rgriff23/Olympic_history)

## Layout

- `prep/prepare_data.py`: turns `raw/athlete_events.csv` and `raw/noc_regions.csv` into `docs/data/games.json` and `docs/data/medals.json`
- `docs/`: the page (GitHub Pages serves this folder)

## Rebuild the data

```bash
mkdir -p raw
curl -L https://raw.githubusercontent.com/rgriff23/Olympic_history/master/data/athlete_events.csv -o raw/athlete_events.csv
curl -L https://raw.githubusercontent.com/rgriff23/Olympic_history/master/data/noc_regions.csv -o raw/noc_regions.csv
python3 prep/prepare_data.py
```

Run locally: `cd docs && python3 -m http.server 8000`, then open http://localhost:8000

## `guess-reveal` build

An alternate version of the page (branch `guess-reveal`) that asks the reader to commit to a guess before each
reveal, modelled on past award-winning DSC 106 projects:

1. **Draw it:** sketch how the share of women Olympians changed from 1948 to 2016, then see the real line and the gap.
2. **Unit chart:** guess how many of Rio's 207 countries won a medal; the spread chart stays blurred until you answer.
3. **Boycott:** guess the Soviet medal count at Moscow 1980, which then loads the Cold War story in the medal chart.
4. **Where would you fit?:** enter your height and weight to find the sport whose average athlete is closest to you.

A scorecard in the Takeaways compares every guess with the data. The guess logic is in `docs/guess.js`.

## build3: decoration and motion

Built on the `guess-reveal` build, adding `docs/decor.js` and `docs/decor.css`:

- Title banner with a drag-to-compare panel, Athens 1896 vs. Rio 2016. It shows photos from `docs/img/athens1896.jpg`
  and `docs/img/rio2016.jpg` when present (credits go in `PHOTO_CREDITS` in `decor.js`); otherwise each side draws
  its athletes to scale, one dot each. It uses only numbers already stated in the intro, so no guess is spoiled.
- Sticky chapter bar with reading progress, chapter numerals, and full-width colour bands per chapter.
- Content slides in on scroll; chart lines draw themselves the first time they are seen.
- Guesses earn gold (within 15%) or silver (within 35%) medals with confetti; the scorecard tallies your medal haul.
- Podium finale in the takeaways. All motion is turned off for readers with "reduce motion" set.
