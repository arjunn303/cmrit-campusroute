const byId = id => document.getElementById(id);
const startInput = byId('start'), goalInput = byId('goal'), crowd = byId('people');
let campus, revision = 0;
const escapeText = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const nameOf = id => escapeText(campus.places[id][0]);
const duration = s => Math.floor(Math.round(s)/60)+'m '+Math.round(s)%60+'s';
const table = (headers, rows) => '<table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';

async function get(url) {
    const response = await fetch(url);
    if (!response.ok) throw Error('Request failed');
    return response.json();
}

function draw(route, closed) {
    const onPath = (path,a,b) => path.some((v,i) =>
        (v===a && path[i+1]===b) || (v===b && path[i+1]===a));
    const base=[], lines=[], overlay=[];
    campus.paths.forEach(([a,b],i)=>{
        const [,x,y]=campus.places[a], [,u,v]=campus.places[b];
        const line = (color,width,dash='none') =>
            `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
        if (closed.includes(i)) {base.push(line('#b43246',5,'3 5'));return;}
        base.push(line('#bbc8be',7));
        if (route && onPath(route.astar.path,a,b)) lines.push(line('#007661',12));
        if (route && onPath(route.bfs.path,a,b)) overlay.push(line('#c86b19',5,'8 6'));
    });
    byId('roads').innerHTML = [...base,...lines,...overlay].join('');
    byId('nodes').innerHTML = Object.entries(campus.places).map(([id,[label,x,y]])=>{
        const selected = [startInput.value,goalInput.value].includes(id);
        const width = label.length*9.8+16;
        const below = ['library','dwani','mech','court','ece'].includes(id);
        const dy = below? 33:-24;
        return `<g transform="translate(${x} ${y})">
        <circle r="10" fill="${selected?'#113e36':'white'}" stroke="${selected?'#b8e879':'#38564d'}" stroke-width="4"/>
        <rect x="${-width/2}" y="${dy-18}" width="${width}" height="25" rx="6" fill="${selected?'#113e36':'white'}"/>
        <text text-anchor="middle" y="${dy}" font-weight="650" font-size="17" fill="${selected?'white':'#193b34'}">${nameOf(id)}</text></g>`;
    }).join('');
}

function explainModel(){
    const m=campus.model;
    const prediction=x=>m.intercept+m.slope*x;
    byId('model').innerHTML=`<p>Linear regression fits the total time on the ${campus.busy_path.map(nameOf).join(' ↔ ')} path.</p>
    <b>${m.intercept.toFixed(2)} + (${m.slope.toFixed(2)} × ${crowd.value}) = ${prediction(+crowd.value).toFixed(1)} s</b>
    <p>Test MAE ${m.mae.toFixed(2)} s · RMSE ${m.rmse.toFixed(2)} s. The included data is synthetic.</p>`+
    table(['Split','People','Time (s)','Fit (s)'],m.rows.map(([s,x,y])=>[s,x,y,prediction(x).toFixed(1)]));
}

async function update(){
    const current=++revision;
    const closed=Array.from(document.querySelectorAll('#closures input:checked'),e=>+e.value);
    const params=new URLSearchParams({start:startInput.value,goal:goalInput.value,people:crowd.value});
    closed.forEach(i=>params.append('closed',i));
    byId('count').textContent=crowd.value;
    byId('closureTitle').textContent=closed.length?'Closed walkways ('+closed.length+')':'Close walkways';
    byId('quiet').classList.toggle('active',+crowd.value===5);
    byId('lunch').classList.toggle('active',+crowd.value===25);
    explainModel();
    try {
        const route=await get('/api/route?'+params);
        if (current!==revision) return;
        byId('error').textContent='';
        draw(route,closed);
        if (!route){
            byId('results').innerHTML='<strong>No route available. Reopen a walkway.</strong>';
            byId('trace').textContent='The destination is unreachable.';
            return;
        }
        const saved=route.bfs.seconds-route.astar.seconds;
        const message=route.astar.path.length===1?'Already at your destination.':
            saved>0.001?'A* saves '+saved.toFixed(1)+' seconds over BFS.':'Both routes take the same time.';
        byId('results').innerHTML=[route.astar,route.bfs].map((r,i)=>
            `<article>${i?'BFS':'A*'} · ${r.legs.length} links<b>${duration(r.seconds)}</b>${r.path.map(nameOf).join(' → ')}</article>`
        ).join('')+'<strong>'+message+'</strong>';
        byId('trace').innerHTML=table(['Location','g','h','f = g + h'],route.trace.map(([id,...values])=>
            [nameOf(id),...values.map(v=>v.toFixed(1))]));
    } catch {
        if (current===revision) fail();
    }
}

function fail(){
    byId('results').innerHTML=byId('trace').innerHTML=byId('roads').innerHTML=byId('nodes').innerHTML='';
    byId('error').textContent='Cannot load routes. Start app.py and open the address printed in the terminal.';
}

function reset(){
    startInput.value='gate'; goalInput.value='ece'; crowd.value=25;
    document.querySelectorAll('#closures input').forEach(c=>c.checked=false);
    return update();
}

async function init(){
    campus=await get('/api/campus');
    for(const [id,[name]] of Object.entries(campus.places)){
        for(const select of [startInput,goalInput]) select.add(new Option(name,id));
    }
    byId('busy').innerHTML=campus.busy_path.map(nameOf).join(' ↔ ');
    byId('closures').innerHTML=campus.paths.map(([a,b],i)=>
        `<label><input type="checkbox" value="${i}"> ${nameOf(a)} ↔ ${nameOf(b)}</label>`).join('');
    byId('closures').onchange=startInput.onchange=goalInput.onchange=crowd.oninput=update;
    byId('swap').onclick=()=>{
        [startInput.value,goalInput.value]=[goalInput.value,startInput.value];
        return update();
    };
    byId('quiet').onclick=()=>{crowd.value=5;return update();};
    byId('lunch').onclick=()=>{crowd.value=25;return update();};
    byId('reset').onclick=reset;
    await reset();
}
init().catch(fail);
