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
