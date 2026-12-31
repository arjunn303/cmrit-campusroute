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
    const small=compact.matches;
    const places=Object.fromEntries(Object.entries(campus.places).map(([id,[name,x,y]])=>
        [id,[name,...(small && portrait[id] ? portrait[id] : [x,y])]]));
    byId('diagram').setAttribute('viewBox',small?'0 0 540 700':'0 0 1000 600');
    for(const key of ['badge','landscape','portrait'])
        byId(key).setAttribute('display',small===(key==='portrait')?'inline':'none');
    const includes = (path,a,b) => path.some((v,i) =>
        (v===a && path[i+1]===b) || (v===b && path[i+1]===a));
    const base=[], lines=[], overlay=[];
    campus.paths.forEach(([a,b],i)=>{
        const [,x,y]=places[a], [,u,v]=places[b];
        const line = (color,width,dash='none') =>
            `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" stroke-linecap="round" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
        base.push(line('#cfdbcd',20),line('#fffdf6',16));
        if (closed.includes(i)) {lines.push(line('#a03951',6,'1 11'));return;}
        if (route && mode!=='short' && includes(route.astar.path,a,b)) lines.push(line('#076957',12));
        if (route && mode!=='fast' && includes(route.bfs.path,a,b)) overlay.push(line('#ee8b30',6,'8 12'));
    });
    byId('roads').innerHTML = [...base,...lines,...overlay].join('');
    byId('nodes').innerHTML = Object.entries(places).map(([id,[label,x,y]])=>{
        const selected = [startInput.value,goalInput.value].includes(id);
        const width = label.length*9.2+24;
        const dy = ['field','library','mech','court','ece','canteen','dwani'].includes(id)? 43:-30;
        return `<g transform="translate(${x} ${y})" role="button" tabindex="0" data-node="${id}" aria-label="Go to ${nameOf(id)}">
        <circle r="${selected?17:10}" fill="${selected?'#113e36':'white'}" stroke="${selected?'#d7fb8c':'#456b61'}" stroke-width="4"/>
        <text text-anchor="middle" y="6" fill="white" font-size="17" font-weight="700">${selected?(id===startInput.value?'A':'B'):''}</text>
        <rect x="${-width/2}" y="${dy-21}" width="${width}" height="30" rx="8" fill="${selected?'#113e36':'white'}"/>
        <text text-anchor="middle" y="${dy}" font-weight="650" font-size="18" fill="${selected?'white':'#193b34'}">${nameOf(id)}</text></g>`;
    }).join('');
    const focus=route?.[mode==='short'?'bfs':'astar'];
    byId('stat').innerHTML=focus?`<text x="793" y="290" font-size="16" letter-spacing="2">${mode==='short'?'BFS':'A*'} WALK TIME</text>
        <text x="793" y="357" font-size="54" font-weight="700">${duration(focus.seconds)}</text>
        <text x="793" y="398" font-size="17">${focus.legs.length} links · ${crowd.value} people</text>`:'<text x="793" y="345" font-size="23">No open route</text>';
    byId('legs').innerHTML=focus?.legs.length?'<h2>'+(mode==='short'?'BFS':'A*')+' walk breakdown</h2>'+table(['Walkway','Time','Elapsed'],focus.legs.map((s,i)=>[
        nameOf(focus.path[i])+' → '+nameOf(focus.path[i+1]),s.toFixed(1)+' s',duration(focus.legs.slice(0,i+1).reduce((a,b)=>a+b,0))
    ])):'';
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
    byId('count').textContent=crowd.value+' people';
    byId('busy').innerHTML=campus.busy_path.map(nameOf).join(' ↔ ')+' · '+(campus.model.intercept+campus.model.slope*crowd.value).toFixed(0)+' s predicted';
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
            `<article><small>${i?'BFS · Fewest links':'A* · Fastest'} (${r.legs.length})</small><b>${duration(r.seconds)}</b><div>${r.path.map(nameOf).join(' → ')}</div></article>`
        ).join('')+'<strong>'+message+'</strong>';
        byId('trace').innerHTML=table(['Location','g','h','f = g + h'],route.trace.map(([id,...values])=>
            [nameOf(id),...values.map(v=>v.toFixed(1))]));
    } catch {
        if (current===revision) fail();
    }
}

function fail(){
    byId('stat').innerHTML=byId('legs').innerHTML=byId('results').innerHTML=byId('trace').innerHTML=byId('roads').innerHTML=byId('nodes').innerHTML='';
    byId('error').textContent='Cannot load routes. Start app.py and open the address printed in the terminal.';
}

const compact=matchMedia('(max-width: 620px), (min-width: 821px) and (max-width: 1000px)');
const portrait={gate:[435,95],admin:[239,95],science:[435,272],library:[239,272],hostel:[74,272],
    field:[106,436],dwani:[271,436],canteen:[435,436],court:[85,602],mech:[271,602],ece:[435,602]};
let mode='compare';
function setMode(id){
    mode=id;
    for(const key of ['compare','fast','short']) byId(key).setAttribute('aria-pressed',key===id);
}
function switchTab(lab){
    byId('walk').hidden=lab;
    byId('analysis').hidden=!lab;
    byId('heading').textContent=lab?'Algorithm lab':'Plan your walk';
    byId('lab').setAttribute('aria-pressed',lab);
    byId('planner').setAttribute('aria-pressed',!lab);
}
function setup(){
    compact.addEventListener('change',update);
    byId('smallTrees').innerHTML=Array.from({length:14},(_,i)=>
        `<use href="#tree" x="39" y="${110+i*34}"/><use href="#tree" x="510" y="${110+i*34}"/>`).join('');
    for(const key of ['compare','fast','short']) byId(key).onclick=()=>{setMode(key);update();};
    byId('planner').onclick=()=>switchTab(false);
    byId('lab').onclick=()=>switchTab(true);
    byId('nodes').onclick=async e=>{
        const id=e.target.closest('[data-node]')?.dataset.node;
        if(!id) return;
        goalInput.value=id;
        await update();
        if(e.detail===0) document.querySelector('[data-node="'+CSS.escape(id)+'"]')?.focus();
    };
    byId('nodes').onkeydown=e=>{
        if(['Enter',' '].includes(e.key)){
            e.preventDefault();
            e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
        }
    };
    const trees=[];
    for(const [x,y,n,dx,dy] of [[50,206,6,0,26],[164,76,4,29,0],[427,90,3,25,0],
        [841,83,4,27,0],[596,360,5,0,25],[654,225,11,27,0],[663,518,10,28,0],
        [647,255,8,0,30],[933,262,8,0,30],[129,544,6,28,0],[410,224,3,25,0],
        [690,460,4,26,5],[858,461,2,29,-4],[406,466,3,29,0]]){
        for(let i=0;i<n;i++) trees.push(`<use href="#tree" transform="translate(${x+i*dx} ${y+i*dy}) scale(${.72+(i%3)*.14})"/>`);
    }
    byId('trees').innerHTML=trees.join('');
}

function reset(){
    setMode("compare");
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
    setup();
    await reset();
}
init().catch(fail);
