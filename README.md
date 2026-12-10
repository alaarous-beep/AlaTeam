# SwimCoach Pro v1.3
Coach-focused PWA with two training groups: **Team Performance** and **High Performance**.

Features: swimmer records with group, six-lane stopwatch (swimmer + event per lane, saves to Results), workout builder per group, results and best times (all events incl. 400 Free, 800 Free, 400 IM) with group filter, attendance by group, JSON backup/restore, offline cache.

Meet results: Results page > Import meet results reads the Hy-Tek Meet Manager export (ZIP, .CL2 or .SD3), lets you choose your team, previews matched swimmers and imports them without duplicates. Yard results are skipped. There is no live Meet Mobile connection.

Old data/backups with Beginner or Junior groups are converted to Team Performance; Elite groups are converted to High Performance. Group can be changed on each swimmer card.

Publish on GitHub Pages: upload the CONTENTS of this folder (including the `icons` folder) to the repository root; Settings > Pages > Deploy from a branch > main > /(root) > Save.
Install: open the published HTTPS URL in the browser and choose Install app / Add to Home Screen.
Data is local to each browser/device. To transfer, export JSON on one device and import on the other.
