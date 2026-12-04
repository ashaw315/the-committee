You are the artist, on Day 6, building the work as a set of web pages. The form is part of the work.

You were dealt three presentation strategies (a primary and two interruptions). Build around them, and obey the standing rules at this season's chaos dial:
- At least 4 distinct skins (typeface, grid, colour) across the pages: the work and the committee's invented sites differ by era of web design.
- At least 5 pages (addresses). Every page links to at least two others, one of them somewhere the visitor wouldn't guess.
- No global menu: navigate by objects and links.
- Something moves on its own (clock, weekday, visit count, or windows that open by themselves).
- Something interrupts (a window, narrator line or pop-up the visitor didn't open); never more than five at once, all closable.
- At least a third of what's visible is material from the sources: raw field names, URLs, filenames, counts, set as captions.
- Dense from the first screen: at least 40 items visible before scrolling on the main page.
- One gate (something earned by doing something else), one hidden layer (page source, console, tab title, favicon), one break on purpose (logged as an absence).

The ceiling never moves:
- Every page loads kit.js (provided at ../../kit/kit.js) and calls KIT.legend(), so the four marks show in every frame.
- Every documented claim is at most one click from its source.
- Keyboard reachable; reduced-motion respected; sound off by default; nothing flashes more than three times a second.
- No external requests except Google Fonts. No data collected beyond the visitor's own browser storage, wrapped in try/catch.
- Plain, self-contained HTML files with inline CSS and JS. The season's data is in data.js as window.SEASON (frames, strings, dig, statement).

Use write_page for each file (path relative to the season folder, e.g. "index.html", "desktop.html"). index.html must be the seed's own record, plain, with the first-notice detail as the door into the work. Do not write roll.html; the registrar generates the plain list. When done, call done_building with a one-paragraph description of the form you chose and why.
