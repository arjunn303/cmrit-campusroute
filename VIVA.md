# BEC515A presentation guide

## Opening

“Suppose I am at the main gate during lunch. The canteen path has fewer links, but walking through a crowd takes time. I use a regression model to estimate that delay as part of the total walking time. Then I run two search algorithms on the same campus graph to see whether taking an extra link saves time.”

## One worked example

The inputs are a start, goal, crowd count and any closed paths. With the original graph and all paths open, the common approach from the gate through Admin to Basic Science costs 78 + 54 = 132 seconds.

- Canteen route takes 132 + 32 + (38 + 2x) = 202 + 2x seconds.
- Library and Dwani route takes 132 + 29 + 31 + 47 = 239 seconds.

Solving 202 + 2x = 239 gives x = 18.5. At 18 people the first route takes 238 seconds. At 19 it takes 240. The search discovers the switch by comparing costs. The threshold is never coded into the algorithm.

## Five syllabus connections

1. **Intelligent agents.** The performance measure is predicted trip time. The environment is a graph of campus paths. The actuator is the displayed recommendation. Sensors are manual crowd and closure inputs. The graph stays static during a query.
2. **Uninformed search.** A state is a location. An action moves to a neighbour. BFS visits nodes in increasing depth with a FIFO queue. Its first path has the minimum link count. BFS takes O(V + E) time.
3. **Informed search.** A* chooses minimum f = g + h. g is accumulated seconds. Compute the fewest remaining links with BFS from the goal, then multiply by the cheapest open link time. This lower bound is admissible. Neighbours differ by at most one hop, and any link costs at least the minimum, so h is consistent. At lunch the gate has h = 4 × 29 = 116 s. At Admin, f = 78 + 87 = 165 s. The heap search costs O((V + E) log V) on this simple graph. Reverse BFS adds overhead on a small graph.
4. **Supervised learning.** Each feature x is a count, each label y a time in seconds. Least squares fits slope = sum((x − mean x)(y − mean y)) / sum((x − mean x)²), then intercept = mean y − slope × mean x. The sample fit gives 38 seconds at zero people and 2 extra seconds per person. BFS and A* perform search. Only regression learns parameters.
5. **Evaluation.** Eleven synthetic training rows and five held-out examples give absolute errors 2, 3, 1, 2 and 2 seconds. MAE = 10/5 = 2 s. RMSE = √(22/5) ≈ 2.10 s. These measure one edge. To validate route quality, separately compare observed trip times along alternative routes under similar conditions.

## Likely questions

**Why use A* if you already computed BFS?** BFS supplies hop counts. Its result alone cannot rank routes by time. A* incorporates nonuniform costs. Dijkstra would also work, and setting h to zero yields uniform-cost search.

**Why avoid straight-line distance?** The SVG is a schematic with no reliable scale. The hop-based lower bound has units of seconds.

**What if a path closes?** Remove both directions, recompute the lower bound and search again. The app reports no route when the goal is disconnected.

**What is the biggest limitation?** The graph and synthetic labels require field validation. Counting people manually also assumes crowd conditions remain similar during a trip. A poor prediction can lead to a slow real walk even when A* is optimal on the supplied weights.
