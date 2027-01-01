# CampusRoute · CMRIT Bengaluru

[Open the live demo](https://cmrit-campusroute.vercel.app/) · 

Compare BFS and A* on an approximate CMRIT campus map. Linear regression predicts the walking time on one crowded path from simulated observations. Try **Quiet** and **Lunch** to see when the fastest route changes.

## Explore the demo

Select a destination on the map or use the dropdowns. Compare the routes side by side, isolate either path with the A* and BFS buttons, and inspect each walking leg. Use **Algorithm lab** for the regression fit, test errors and A* expansion trace. Both views share the same inputs. On small screens the schematic rearranges landmarks for readability. All costs stay the same.

[Editable Figma assets](design/README.md) · [Desktop planner](design/Planner.svg) · [Mobile planner](design/Mobile-planner.svg) · [Algorithm lab](design/Algorithm-lab.svg)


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

## Files and design

- app.py serves a local browser UI on an automatically selected loopback port. GET /api/campus provides the graph and fit. GET /api/route?start=gate&goal=ece&people=25&closed=4 closes path index 4. Repeat closed for more closures. A disconnected query returns JSON null.
- routing.py fits linear regression once at startup and implements BFS and A* with Python's deque and heapq.
- data/campus.json contains display coordinates and two-way links. walks.csv contains synthetic observations.
- web/index.html, style.css and app.js render the SVG, controls, predictions and trace.
- tests/test_routes.py checks the supplied scenario, invalid inputs, isolation of training labels, closures and shortest paths.
- .vscode contains launch settings and extension recommendations.
day out of model selection. Restart app.py to refit. Review test errors and compare actual end-to-end walks before reporting results. Update simulation labels only to reflect verified changes.
5. Run `python -m unittest discover -s tests -v` on the original fixture. After changing the data, update fixture-specific expectations in test_model, test_demo and test_disconnected. The all-pairs oracle recalculates its reference answers.

The current synthetic scores illustrate the calculations only. Performance on real CMRIT walks is unknown.
