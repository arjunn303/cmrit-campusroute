// Browser implementation for static hosting, checked against routing.py.
const training = dataset.rows.filter(row => row[0] === 'train');
const heldOut = dataset.rows.filter(row => row[0] === 'test');
const avg = xs => xs.reduce((a,b)=>a+b,0)/xs.length;
const mx = avg(training.map(r=>r[1])), my = avg(training.map(r=>r[2]));
const slope = avg(training.map(([,x,y])=>(x-mx)*(y-my))) /
              avg(training.map(([,x])=>(x-mx)**2));
const intercept = my - slope*mx;
const errors = heldOut.map(([,x,y])=>intercept+slope*x-y);
dataset.model = {slope,intercept,rows:dataset.rows,mae:avg(errors.map(Math.abs)),
                 rmse:Math.sqrt(avg(errors.map(x=>x*x)))};

function findRoute(start,goal,people,closed,measured=null){
    const graph = Object.fromEntries(Object.keys(dataset.places).map(id=>[id,[]]));
    let minimum = Infinity;
    dataset.paths.forEach(([a,b,seconds],i)=>{
        if(closed.includes(i)) return;
        if(dataset.busy_path.includes(a) && dataset.busy_path.includes(b))
            seconds = measured ?? (intercept + slope*people);
        minimum = Math.min(seconds,minimum);
        graph[a].push([b,seconds]);
        graph[b].push([a,seconds]);
    });
    if(!isFinite(minimum)) minimum=0;
    function bfs(root){
        const queue=[root], depth={[root]:0}, parent={};
        for(const u of queue) for(const [v] of graph[u]){
            if(v in depth) continue;
            depth[v]=depth[u]+1;
            parent[v]=u;
            queue.push(v);
        }
        return {depth,parent};
    }
    function result(parent){
        const path=[goal],legs=[];
        while(path[0]!==start){
            const v=path[0], u=parent[v];
            legs.unshift(graph[u].find(([node])=>node===v)[1]);
            path.unshift(u);
        }
        return {path,legs,seconds:legs.reduce((s,w)=>s+w,0)};
    }
    const forward=bfs(start);
    if(!(goal in forward.depth)) return null;
    const {depth}=bfs(goal), h=id=>minimum*depth[id];
    const cost={[start]:0}, parent={},trace=[],open=[[h(start),0,start]];
    while(open.length){
        open.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2].localeCompare(b[2]));
        const [f,g,u]=open.shift();
        if(g>cost[u]) continue;
        trace.push([u,g,h(u),f]);
        if(u===goal) return {bfs:result(forward.parent),astar:result(parent),trace};
        for(const [v,w] of graph[u]){
            if(g+w >= (cost[v]??Infinity)) continue;
            cost[v]=g+w;
            parent[v]=u;
            open.push([g+w+h(v),g+w,v]);
        }
    }
    return null;
}

async function get(url){
    if(url==='/api/campus') return dataset;
    const q=new URLSearchParams(url.split('?')[1]);
    return findRoute(q.get('start'),q.get('goal'),Number(q.get('people')),q.getAll('closed').map(Number),q.has('seconds')?Number(q.get('seconds')):null);
}
