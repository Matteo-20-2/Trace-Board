lucide.createIcons();
const canvas = document.getElementById('whiteboard'), ctx = canvas.getContext('2d');
const toolbar = document.getElementById('toolbar'), homeScreen = document.getElementById('home-screen');
const startBtn = document.getElementById('start-btn');

let isDrawing = false, currentTool = 'pen', zoom = 1, showGrid = true;
let offset = { x: 0, y: 0 }, paths = [], redoStack = [], currentPath = null;

window.onload = () => {
    const saved = localStorage.getItem('trace_session_v4');
    if (saved) { loadData(saved); enterApp(); }
};

startBtn.onclick = enterApp;
function enterApp() {
    homeScreen.classList.add('hidden');
    toolbar.classList.remove('hidden');
    canvas.classList.remove('hidden');
    toolbar.style.top = "10px"; toolbar.style.left = "50%"; toolbar.style.transform = "translateX(-50%)";
    resize();
}

function resize() {
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    render();
}
window.onresize = resize;

function saveData() {
    localStorage.setItem('trace_session_v4', JSON.stringify({
        paths: paths, zoom: zoom, offset: offset,
        gridColor: document.getElementById('grid-color-picker').value, showGrid: showGrid
    }));
}

function loadData(json) {
    const d = JSON.parse(json);
    paths = d.paths || []; zoom = d.zoom || 1; offset = d.offset || {x:0, y:0};
    showGrid = d.showGrid !== undefined ? d.showGrid : true;
    document.getElementById('grid-color-picker').value = d.gridColor || "#f0f0f0";
}

let isDraggingToolbar = false;
toolbar.onpointerdown = (e) => {
    if (e.target.tagName === 'BUTTON' || e.target.tagName === 'INPUT') return;
    isDraggingToolbar = true;
    toolbar.setPointerCapture(e.pointerId);
};

window.addEventListener('pointermove', (e) => {
    if (!isDraggingToolbar) return;
    const x = e.clientX, y = e.clientY, p = 60;
    if (y < p) { 
        toolbar.className = "horizontal"; toolbar.style.top = "10px"; toolbar.style.left = "50%"; toolbar.style.bottom = "auto"; toolbar.style.transform = "translateX(-50%)";
    } else if (x < p) { 
        toolbar.className = "vertical"; toolbar.style.left = "10px"; toolbar.style.top = "50%"; toolbar.style.right = "auto"; toolbar.style.transform = "translateY(-50%)";
    } else if (x > window.innerWidth - p) { 
        toolbar.className = "vertical"; toolbar.style.right = "10px"; toolbar.style.left = "auto"; toolbar.style.top = "50%"; toolbar.style.transform = "translateY(-50%)";
    } else if (y > window.innerHeight - p) { 
        toolbar.className = "horizontal"; toolbar.style.bottom = "10px"; toolbar.style.top = "auto"; toolbar.style.left = "50%"; toolbar.style.transform = "translateX(-50%)";
    } else { 
        toolbar.style.left = `${x}px`; toolbar.style.top = `${y}px`; toolbar.style.transform = "translate(-50%, -50%)";
    }
});
window.addEventListener('pointerup', () => isDraggingToolbar = false);

function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (showGrid) {
        ctx.save(); ctx.translate(offset.x, offset.y); ctx.scale(zoom, zoom);
        const s = 50; ctx.beginPath(); ctx.strokeStyle = document.getElementById('grid-color-picker').value; ctx.lineWidth = 0.5/zoom;
        const sX = Math.floor(-offset.x/zoom/s)*s-s, sY = Math.floor(-offset.y/zoom/s)*s-s;
        for (let x=sX; x<=sX+(canvas.width/zoom)+s*2; x+=s) { ctx.moveTo(x,sY); ctx.lineTo(x,sY+(canvas.height/zoom)+s*2); }
        for (let y=sY; y<=sY+(canvas.height/zoom)+s*2; y+=s) { ctx.moveTo(sX,y); ctx.lineTo(sX+(canvas.width/zoom)+s*2,y); }
        ctx.stroke(); ctx.restore();
    }
    const temp = document.createElement('canvas'); temp.width = canvas.width; temp.height = canvas.height;
    const tCtx = temp.getContext('2d'); tCtx.translate(offset.x, offset.y); tCtx.scale(zoom, zoom);
    paths.forEach(el => drawElement(tCtx, el));
    if (currentPath) drawElement(tCtx, currentPath);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(temp, 0, 0);
    document.getElementById('zoom-level').innerText = Math.round(zoom * 100) + "%";
}

function drawElement(t, el) {
    t.save();
    if (el.type === 'eraser') t.globalCompositeOperation = 'destination-out';
    else { t.globalCompositeOperation = 'source-over'; t.globalAlpha = el.opacity || 1; }
    t.lineCap = 'round'; t.lineJoin = 'round'; t.strokeStyle = el.color; t.lineWidth = el.size;
    if (el.type === 'text') { t.fillStyle = el.color; t.font = `${el.size * 2}px Inter, sans-serif`; t.fillText(el.text, el.x, el.y); }
    else {
        const p = el.points; if (!p || p.length < 2) return;
        t.beginPath(); t.moveTo(p[0].x, p[0].y);
        if (['pen', 'eraser', 'highlighter'].includes(el.type)) p.forEach(pt => t.lineTo(pt.x, pt.y));
        else if (el.type === 'line' || el.type === 'arrow') {
            t.lineTo(p[1].x, p[1].y);
            if (el.type === 'arrow') {
                const h = 10 + el.size, a = Math.atan2(p[1].y-p[0].y, p[1].x-p[0].x);
                t.lineTo(p[1].x-h*Math.cos(a-Math.PI/6), p[1].y-h*Math.sin(a-Math.PI/6));
                t.moveTo(p[1].x, p[1].y); t.lineTo(p[1].x-h*Math.cos(a+Math.PI/6), p[1].y-h*Math.sin(a+Math.PI/6));
            }
        } else if (el.type === 'rect') t.strokeRect(p[0].x, p[0].y, p[1].x-p[0].x, p[1].y-p[0].y);
        else if (el.type === 'circle') t.arc(p[0].x, p[0].y, Math.hypot(p[1].x-p[0].x, p[1].y-p[0].y), 0, Math.PI*2);
        t.stroke();
    }
    t.restore();
}

canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId); isDrawing = true;
    const coords = { x: (e.clientX - offset.x) / zoom, y: (e.clientY - offset.y) / zoom };
    if (currentTool === 'text') {
        const t = prompt("Testo:");
        if (t) { paths.push({ type: 'text', text: t, x: coords.x, y: coords.y, color: document.getElementById('color-picker').value, size: document.getElementById('size-slider').value }); saveData(); }
        isDrawing = false; render(); return;
    }
    if (currentTool === 'hand') return;
    currentPath = { type: currentTool, color: document.getElementById('color-picker').value, size: document.getElementById('size-slider').value/zoom, points:[coords,coords], opacity: currentTool === 'highlighter' ? 0.3 : 1 };
};

canvas.onpointermove = (e) => {
    if (!isDrawing) return;
    if (currentTool === 'hand') { offset.x += e.movementX; offset.y += e.movementY; }
    else if (currentPath) {
        const coords = { x: (e.clientX - offset.x) / zoom, y: (e.clientY - offset.y) / zoom };
        if (['pen', 'eraser', 'highlighter'].includes(currentTool)) currentPath.points.push(coords);
        else currentPath.points[1] = coords;
    }
    render();
};

canvas.onpointerup = () => { if (isDrawing && currentPath) { paths.push(currentPath); redoStack=[]; saveData(); } isDrawing = false; currentPath = null; render(); };

document.getElementById('save-pdf').onclick = () => {
    if (!paths.length) return;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    paths.forEach(el => {
        if (el.points) el.points.forEach(p => { minX=Math.min(minX,p.x); minY=Math.min(minY,p.y); maxX=Math.max(maxX,p.x); maxY=Math.max(maxY,p.y); });
        else if (el.type === 'text') { minX=Math.min(minX,el.x); minY=Math.min(minY,el.y-el.size); maxX=Math.max(maxX,el.x+100); maxY=Math.max(maxY,el.y+el.size); }
    });
    const pad = 50, w = (maxX-minX)+pad*2, h = (maxY-minY)+pad*2;
    const eCanv = document.createElement('canvas'); eCanv.width = w; eCanv.height = h;
    const eCtx = eCanv.getContext('2d'); eCtx.fillStyle = "#ffffff"; eCtx.fillRect(0,0,w,h);
    eCtx.translate(-minX+pad, -minY+pad); paths.forEach(el => drawElement(eCtx, el));
    const pdf = new jspdf.jsPDF(w>h?'l':'p', 'px', [w, h]);
    pdf.addImage(eCanv.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, w, h);
    pdf.save("trace-board.pdf");
};

document.querySelectorAll('button[id$="-tool"]').forEach(btn => btn.onclick = () => {
    document.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); currentTool = btn.id.replace('-tool', '');
});
document.getElementById('undo-btn').onclick = () => { if (paths.length) { redoStack.push(paths.pop()); render(); saveData(); } };
document.getElementById('grid-toggle').onclick = () => { showGrid = !showGrid; render(); saveData(); };
document.getElementById('zoom-in').onclick = () => { zoom *= 1.2; render(); };
document.getElementById('zoom-out').onclick = () => { zoom /= 1.2; render(); };
document.getElementById('clear-board').onclick = () => { if(confirm("Reset?")) { localStorage.clear(); location.reload(); }};