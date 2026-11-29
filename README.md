# LandingPage

Landing Page von Gnomon Practice, live unter https://gnomonpractice.com/.

## Vor jedem Commit

Im Repo-Root ausführen:

```sh
sh scripts/sync-projects-registry.sh    # nach Änderungen an projects/*/meta.js
node scripts/sync-asset-versions.mjs    # nach Änderungen an Skripten, style.css oder favicon.png
node --test tests/
```

`sync-asset-versions.mjs` schreibt in `index.html` zu jeder Datei eine Version, die aus ihrem Inhalt berechnet ist. So holt der Browser geänderte Dateien neu, statt alte und neue Fassungen zu mischen. Wird der Schritt vergessen, schlägt der Test `asset-versions` fehl.
