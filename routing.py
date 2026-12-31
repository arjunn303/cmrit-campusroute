"""CMRIT route experiment. Edge weights are seconds, never screen distances."""
import csv
import json
import math
from collections import deque
from heapq import heappop, heappush
from pathlib import Path
from statistics import mean

DATA = Path(__file__).parent / "data"


def fit(rows):
    """Least squares on training rows, then evaluate once on held-out walks."""
    train = [(x, y) for split, x, y in rows if split == "train"]
    test = [(x, y) for split, x, y in rows if split == "test"]
    if len(train) + len(test) != len(rows) or not test or not train:
        raise ValueError("Use train and test rows in walks.csv")
    if any(not 0 <= x <= 30 or not 0 < y < 86400 for _, x, y in rows):
        raise ValueError("Expected 0–30 people and positive walk times below one day")
    mx, my = mean(x for x, _ in train), mean(y for _, y in train)
    variance = sum((x - mx)**2 for x, _ in train)
    if not variance:
        raise ValueError("Training requires at least two different counts")
    slope = sum((x - mx)*(y - my) for x, y in train) / variance
    intercept = my - slope * mx
    if min(intercept, intercept + slope * 30) <= 0:
        raise ValueError("Fitted walking times must stay positive")
    errors = [intercept + slope*x - y for x, y in test]
    return dict(slope=slope, intercept=intercept, mae=mean(map(abs, errors)),
                rmse=math.sqrt(mean(e*e for e in errors)), rows=rows)


def load():
    campus = json.loads((DATA / "campus.json").read_text(encoding="utf8"))
    with (DATA / "walks.csv").open(encoding="utf-8-sig") as file:
        rows = [(r["split"], int(r["people"]), float(r["total_seconds"]))
                for r in csv.DictReader(file)]
    seen = set()
    for a, b, seconds in campus["paths"]:
        pair = frozenset((a, b))
        if (a == b or pair in seen or not pair.issubset(campus["places"])
                or not 0 < seconds < 86400):
            raise ValueError(f"Invalid path {a} to {b}")
        seen.add(pair)
    if frozenset(campus["busy_path"]) not in seen:
        raise ValueError("Missing busy path")
    return campus, fit(rows)


def graph_for(campus, model, people, closed):
    graph = {p: {} for p in campus["places"]}
    prediction = model["intercept"] + model["slope"] * people
    for i, (a, b, seconds) in enumerate(campus["paths"]):
        if i in closed:
            continue
        if {a, b} == set(campus["busy_path"]):
            seconds = prediction
        graph[a][b] = graph[b][a] = seconds
    return graph


def hops(graph, start):
    """FIFO traversal gives the minimum number of edges from start."""
    queue = deque([start])
    depth, parent = {start: 0}, {start: None}
    while queue:
        u = queue.popleft()
        for v in graph[u]:
            if v not in depth:
                parent[v] = u
                depth[v] = depth[u] + 1
                queue.append(v)
    return depth, parent


def result(graph, parent, goal):
    path = [goal]
    while parent[path[-1]] is not None:
        path.append(parent[path[-1]])
    path.reverse()
    legs = [graph[a][b] for a, b in zip(path, path[1:])]
    return dict(path=path, legs=legs, seconds=sum(legs))


def solve(graph, start, goal):
    _, bfs_parent = hops(graph, start)
    if goal not in bfs_parent:
        return None
    # Every remaining segment costs at least the cheapest open edge.
    depth, _ = hops(graph, goal)
    minimum = min((w for row in graph.values() for w in row.values()), default=0)
    h = {u: n * minimum for u, n in depth.items()}
    costs, parent, trace = {start: 0}, {start: None}, []
    frontier = [(h[start], 0, start)]
    while frontier:
        f, g, u = heappop(frontier)
        if g > costs[u]:
            continue
        trace.append([u, g, h[u], f])
        if u == goal:
            return dict(bfs=result(graph, bfs_parent, goal),
                        astar=result(graph, parent, goal), trace=trace)
        for v, weight in graph[u].items():
            candidate = g + weight
            if candidate < costs.get(v, math.inf):
                costs[v], parent[v] = candidate, u
                heappush(frontier, (candidate + h[v], candidate, v))
