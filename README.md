# CampusRoute · CMRIT Bengaluru

[Open the live demo](https://cmrit-campusroute.vercel.app/) · [Viva guide](VIVA.md)

Compare BFS and A* on an approximate CMRIT campus map. Linear regression predicts the walking time on one crowded path from simulated observations. Try **Quiet** and **Lunch** to see when the fastest route changes.

## Current conditions

Choose **Observe** on a phone. Count people by the canteen and enter a whole number from 0 to 30. **Use current count** runs the synthetic model for that count. Alternatively, press **Start walk** at the canteen and **Finish walk** at the ECE lab. The measured duration replaces the model estimate on that edge in both directions. A closure always wins. Other edges still use sample times.

The app clears the route five minutes after recording a phone reading. Export the CSV before closing or refreshing. The log stays in the current tab. Only rows with total_seconds are timed examples. Collect independent training and test days before replacing walks.csv. No automatic retraining occurs.

**Feed** polls a user-supplied trusted public HTTPS endpoint every 15 seconds. The endpoint must allow CORS for the site, return JSON directly and require no login. Its reading must describe this same walkway. Return an integer people count (0–30), observedAt in ISO 8601 with timezone, and optionally a measured seconds value (1–3600). Example shape with a placeholder timestamp:

```json
{"people": 21, "observedAt": "<current UTC ISO timestamp>", "seconds": 82}
```

Synchronise the counter clock. The app rejects future timestamps and readings aged 60 seconds or more. A failed poll keeps the previous reading only until expiry. Leaving Feed disconnects it. The site has no built-in campus feed, stores no feed credentials, and never publishes phone observations to other users. The standalone page processes readings locally. In Python mode the route request goes to the loopback server.

## Explore the demo

Select a destination on the map or use the dropdowns. Compare the routes side by side, isolate either path with the A* and BFS buttons, and inspect each walking leg. Use **Algorithm lab** for the regression fit, test errors and A* expansion trace. Both views share the same inputs. On small screens the schematic rearranges landmarks for readability. All costs stay the same.

[Editable Figma assets](design/README.md) · [Desktop planner](design/Planner.svg) · [Mobile planner](design/Mobile-planner.svg) · [Algorithm lab](design/Algorithm-lab.svg)

## Run without Python

Double-click index.html. It contains the complete static app. To publish, push the extracted project to GitHub with index.html and vercel.json at the repository root. Import it at https://vercel.com/new using Other and the default root. Only index.html is copied into dist for hosting. No environment variables are required.

The static version fits the model and runs both searches in web/offline.js. After changing the data or UI, run `python build.py` and commit the regenerated index.html. Optional cross-check with Node.js installed using `python check_static.py`. The original Python server remains available below.


A BEC515A classroom project that compares the fewest walking segments with the lowest predicted travel time. It runs locally with Python 3.10+ and a modern browser. No pip packages, API keys, internet, Node installation or database are required.

## Start in VS Code

1. Extract the ZIP. In VS Code choose **File → Open Folder** and select the inner **CampusRoute** folder containing app.py.
2. Open **Terminal → New Terminal**. On Windows run `py app.py`. Use `python app.py` if your Python installation uses that command. On Linux or macOS run `python3 app.py`.
3. The browser opens automatically. If it does not, copy the local address printed in the terminal. Keep the terminal running. Stop with Ctrl+C.

With Microsoft's Python and Python Debugger extensions installed, select the interpreter and use F5 → Run CampusRoute. The second debug configuration runs the tests. Opening web/index.html directly or through Live Server will skip the Python API.

## Two-minute demonstration

1. Select Reset demo. At 25 people, BFS takes 4 links via Canteen in 252 s. A* takes 5 via Central Library and Dwani in 239 s. Show the 13 s saving.
2. Select Quiet. Both use Canteen in 212 s. Compare counts 18 and 19. Explain the switch using [VIVA.md](VIVA.md).
3. With Quiet selected, close Canteen ↔ ECE Lab. Observe the detour. Close Main Gate ↔ Admin to show an unreachable goal. Reset.
4. Select Algorithm lab to inspect the model table and A* trace. Change the origin and destination or swap them.

## Map provenance and scope

The schematic follows the broad approach road, bend, building strip and open ground in [CMRIT Self Study Report, printed p. 251, PDF page 261](https://www.cmrit.ac.in/wp-content/uploads/2021/10/NAAC-volume-1-SSR-1.pdf#page=261). The [college campus page](https://www.cmrit.ac.in/campus/) describes the Central Library, cafeteria, Dwani auditorium and sports facilities. The report also describes facilities on printed p. 257. The map is an original diagram with the approach on the right. Labels on the old plan are indistinct. Building assignments, junctions, access, the ECE lab endpoint and every time are assumptions. No GPS, live counts, surveyed paths, floor navigation or official endorsement. Do not use this prototype for directions.

## Files and design

- app.py serves a local browser UI on an automatically selected loopback port. GET /api/campus provides the graph and fit. GET /api/route?start=gate&goal=ece&people=25&closed=4 closes path index 4. Repeat closed for more closures. A disconnected query returns JSON null.
- routing.py fits linear regression once at startup and implements BFS and A* with Python's deque and heapq.
- data/campus.json contains display coordinates and two-way links. walks.csv contains synthetic observations.
- web/index.html, style.css and app.js render the SVG, controls, predictions and trace.
- tests/test_routes.py checks the supplied scenario, invalid inputs, isolation of training labels, closures and shortest paths.
- .vscode contains launch settings and extension recommendations.

## Calibrate with campus observations

1. Keep a copy of the supplied files. Walk the site, confirm public entrances and record actual junctions. Edit each place as [name, x, y] in a 1010 × 565 SVG. Keep IDs gate and ece for the reset defaults. For the compact layout also edit the portrait coordinates in web/app.js. Adjust the decorative background in web/index.html if needed. Crossed lines only connect at shared node IDs.
2. Add each verified two-way path once as [from, to, seconds]. Use median walking times on ordinary links. Delete inaccessible paths. The model replaces the entire time on busy_path, including its baseline. If changing busy_path, collect a new dataset for that link.
3. At the same point on the busy path, count visible people at departure and time the entire walk in seconds. Record anonymous counts and durations only. Repeat at quiet and busy times in both directions. The model assumes the same effect both ways. Check this assumption.
4. Replace walks.csv with real rows using the existing header. Use train for earlier days and test for a separate day. Include varied counts between 0 and 30. Keep the test day out of model selection. Restart app.py to refit. Review test errors and compare actual end-to-end walks before reporting results. Update simulation labels only to reflect verified changes.
5. Run `python -m unittest discover -s tests -v` on the original fixture. After changing the data, update fixture-specific expectations in test_model, test_demo and test_disconnected. The all-pairs oracle recalculates its reference answers.

The current synthetic scores illustrate the calculations only. Performance on real CMRIT walks is unknown.
