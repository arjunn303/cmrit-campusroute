"""Tests use the included synthetic fixture unless stated otherwise."""
import math
import unittest
from app import CAMPUS, MODEL, route
from routing import fit, graph_for, solve


class RouteTests(unittest.TestCase):
    def test_observations(self):
        url = "start=gate&goal=ece&people=25&seconds=42"
        self.assertEqual(route(url)["astar"]["seconds"], 206)
        self.assertEqual(route(url+"&closed=4")["astar"]["seconds"], 239)
        self.assertEqual(route("start=ece&goal=canteen&people=5&seconds=65")["astar"]["seconds"], 65)
        for value in ("0", "-1", "NaN", "inf", "3601"):
            with self.assertRaises(ValueError):
                route("start=gate&goal=ece&people=5&seconds="+value)

    def test_model(self):
        self.assertAlmostEqual(MODEL["mae"], 2)
        self.assertAlmostEqual(MODEL["slope"], 2)
        self.assertAlmostEqual(MODEL["intercept"], 38)

    def test_no_leakage(self):
        sample = [("train", 0, 20), ("train", 5, 30), ("test", 3, 100)]
        self.assertEqual(fit(sample)["intercept"], 20)
        self.assertEqual(fit(sample)["mae"], 74)

    def test_invalid_data(self):
        with self.assertRaises(ValueError):
            fit([("train", 1, 12), ("test", 4, 30)])

    def test_demo(self):
        for count in range(31):
            r = route(f"start=gate&goal=ece&people={count}")
            self.assertEqual(r["astar"]["seconds"], min(202 + 2*count, 239))
            self.assertEqual(r["bfs"]["seconds"], 202 + 2*count)
            self.assertEqual(r["trace"][-1][2], 0)

    def test_disconnected(self):
        self.assertIsNone(route("start=gate&goal=ece&people=5&closed=0"))

    def test_zero(self):
        self.assertEqual(route("start=ece&goal=ece&people=5")["astar"]["seconds"], 0)

    def test_bad_request(self):
        for query in ("start=gate&goal=ece&people=31", "start=x&goal=ece&people=5",
                      "start=gate&goal=ece&people=10&closed=-1"):
            with self.assertRaises(ValueError):
                route(query)

    def test_all_pairs(self):
        # Independent Floyd-Warshall oracle for travel times and hop counts.
        for count in range(31):
            for closed in [set(), {0}, {4}, {3, 6, 9}]:
                graph = graph_for(CAMPUS, MODEL, count, closed)
                pairs = [(u, v) for u in graph for v in graph]
                times = {(u,v): 0 if u == v else graph[u].get(v, math.inf) for u,v in pairs}
                links = {(u,v): 0 if u == v else 1 if v in graph[u] else math.inf for u,v in pairs}
                for matrix in (times, links):
                    for k in graph:
                        for i, j in pairs:
                            matrix[i,j] = min(matrix[i,j], matrix[i,k]+matrix[k,j])
                for i, j in pairs:
                    r = solve(graph, i, j)
                    if math.isinf(times[i,j]):
                        self.assertIsNone(r)
                    else:
                        self.assertAlmostEqual(r["astar"]["seconds"], times[i,j])
                        self.assertEqual(len(r["bfs"]["legs"]), links[i,j])
