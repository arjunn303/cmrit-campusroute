"""Optional developer test. Requires Node.js and Python."""
import json
import subprocess
from pathlib import Path
from routing import load, graph_for, solve

campus, model = load()
js = Path(__file__).with_name('index.html').read_text('utf8').split('<script>')[1].split('</script>')[0]
subprocess.run(['node','--check'],input=js,text=True,check=True)
cases = []
for people in range(31):
    for blocked in [[],[0],[4],[3,6,9]]:
        graph = graph_for(campus, model, people, blocked)
        for start in graph:
            for goal in graph:
                cases.append([start,goal,people,blocked,solve(graph,start,goal)])
test = """
const assert = require('node:assert/strict');
const cases = JSON.parse(require('fs').readFileSync(0,'utf8'));
for(const [a,b,p,c,expected] of cases) assert.deepEqual(findRoute(a,b,p,c),expected);
console.log(cases.length,'routes match');
"""
subprocess.run(['node','-e',js.split('const byId')[0]+test],input=json.dumps(cases),text=True,check=True)
