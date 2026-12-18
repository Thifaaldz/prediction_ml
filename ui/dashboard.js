export default function mount({parentElement, data}) {
  const root = parentElement.querySelector("#atlas");
  const $ = id => root.querySelector("#" + id);
  const icons = {
    chart:"M3 3v18h18 M8 16v-4 M13 16V5 M18 16V9",
    calendar:"M4 5H20V21H4Z M4 10H20 M8 3V7 M16 3V7",
    info:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v5 M12 7.5v.5",
    download:"M12 3V15 M7 10l5 5 5-5 M4 15v5h16v-5",
    search:"M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0 M15.5 15.5L21 21",
    filter:"M3 7h5m4 0h9M3 17h10m4 0h4 M8 5h4v4H8Z M13 15h4v4h-4Z",
    sort:"M5 6H19M5 12H15M5 18H11", down:"m6 9 6 6 6-6", right:"m9 6 6 6-6 6",
    map:"m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
    layers:"m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5",
    focus:"M3 8V3H8 M16 3H21V8 M21 16V21H16 M8 21H3V16 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    plus:"M5 12H19M12 5V19", minus:"M5 12H19", close:"M6 6L18 18M6 18L18 6",
    back:"M20 12H4M10 6l-6 6 6 6"
  };
  const icon = name => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  root.querySelectorAll("[data-icon]").forEach(i => i.innerHTML = icon(i.dataset.icon));

  const {records, models, diseases, year, p75} = data;
  const fmt = x => x.toLocaleString("id-ID");
  const clean = s => s.toLowerCase().replace(/\s/g, "");
  const escape = s => String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const colors = ["#1ba990","#f2ad35","#eb635c","#588dd9","#936bd6","#df74ab"];
  const total = fmt(records.reduce((sum, r) => sum + r.total, 0));
  const smallScreen = window.matchMedia("(max-width:760px)");
  let k = 3, group = null, selected = null, descending = true, visible;
  const label = i => models[k].labels[i];
  const tone = j => `--tone:${colors[j]};--light:${colors[j]}19`;
  const tag = j => `<span class="tag" style="${tone(j)}"><span class="dot"></span>Klaster ${j+1}</span>`;
  const profile = j => {
    const z = models[k].clusters[j].profile;
    if (z.every(v => v <= 0)) return z.every(v => v < 0) ? "Di bawah rata-rata" : "Sekitar rata-rata atau lebih rendah";
    const top = z.indexOf(Math.max(...z));
    return diseases[top] + " menonjol";
  };
  $("total").textContent = total;
  $("count").textContent = records.length;
  $("year").textContent = year;
  for (const city of [...new Set(records.map(r => r.city))].sort())
    $("city").add(new Option(city, city));

  const options = Object.keys(models).map(Number);
  const decimal = n => n.toLocaleString("id-ID", {minimumFractionDigits:3,maximumFractionDigits:3});
  function matrixData() {
    const m = models[k];
    const names = m.clusters.map((_,i) => "C"+(i+1));
    if ($("matrixType").value === "agreement") {
      const seeds = m.agreement.map((_,i) => String(42+i));
      return {
        title:"Seed", rows:seeds, columns:seeds, values:m.agreement,
        caption:"Adjusted Rand Index (ARI) untuk setiap pasangan seed. Nilai 1 berarti pembagian kecamatan identik.",
        limits:["−1","0","1"], signed:true
      };
    }
    if ($("matrixType").value === "profile") {
      return {
        title:"Penyakit", rows:diseases, columns:names,
        values:diseases.map((_,d) => m.clusters.map(c=>c.profile[d])),
        caption:"Rata-rata skor z per penyakit. Nilai positif berarti jumlah kasus di atas rata-rata DKI Jakarta.",
        limits:["≤ −2","0","≥ 2"], signed:true
      };
    }
    const max = Math.max(...m.distances.flat());
    return {
      title:"Klaster", rows:names, columns:names, values:m.distances,
      caption:"Jarak Euclidean antara pusat klaster pada tujuh indikator terstandardisasi. Nilai besar menandakan profil yang lebih berbeda.",
      limits:["0 · Dekat",fmt(max/2),fmt(max)+" · Jauh"], signed:false
    };
  }
  function drawMatrix() {
    const m = matrixData();
    const active = $("matrixType").value || "distances";
    for (const n of options) {
      for (const type of ["distances", "agreement", "profile"]) {
        $("matrix-"+type+"-"+n).hidden = n !== k || type !== active;
      }
    }
    $("matrixCaption").textContent = m.caption;
    $("matrixScale").innerHTML = `<span class="gradient ${m.signed?"diverging":""}"></span>
      <div>${m.limits.map(v=>`<span>${v}</span>`).join("")}</div>`;
  }
  $("matrixType").onchange = drawMatrix;
  $("matrixDownload").onclick = () => {
    const m = matrixData();
    saveCsv([[m.title,...m.columns],...m.values.map((r,i)=>[m.rows[i],...r])],
      `matriks-${$("matrixType").value}-${year}-k${k}.csv`);
  };

  function chooseK(n) {
    if (k===n) return;
    if (selected!==null) closeDetail();
    $("k").value = String(n);
    $("k").onchange();
  }
  $("testK").innerHTML = options.map(n=>`<button>K = ${n}</button>`).join("");
  $("testK").querySelectorAll("button").forEach((btn,i) => btn.onclick = () => chooseK(options[i]));


  function showEvaluation() {
    const model = models[k];
    $("scope").textContent = `DKI Jakarta · ${year} · ${records.length} kecamatan · ${diseases.length} penyakit · ${model.runs} seed`;
    $("testK").querySelectorAll("button").forEach((btn,i) => btn.setAttribute("aria-pressed",options[i]===k));
    drawMatrix();
    $("comparison").innerHTML = '<div><b>K</b><span>Silhouette ↑</span><span>DBI ↓</span><span>ARI ↑</span><span>SSE</span></div>' +
      options.map(n => {
        const m = models[n];
        return `<button aria-pressed="${n===k}" title="Tampilkan K = ${n} pada peta"><b>${n}</b>
          <span>${decimal(m.silhouette)}</span><span>${decimal(m.dbi)}</span>
          <span>${decimal(m.ari)}</span><span>${decimal(m.inertia)}</span></button>`;
      }).join("");
    $("comparison").querySelectorAll("button").forEach((btn,i) => {
      btn.onclick = () => {
        chooseK(options[i]);
        $("comparison").querySelectorAll("button")[i].focus({preventScroll:true});
      };
    });
    const single = model.clusters.flatMap((c,j) => c.count === 1 ?
      [escape(records[model.labels.indexOf(j)].name)] : []);
    $("distribution").innerHTML = `<h2>Ukuran klaster · K = ${k}</h2>
      <p>${records.length} kecamatan di seluruh DKI Jakarta</p>
      <div class="segments">${model.clusters.map((c,j)=>`<span style="background:${colors[j]};flex:${c.count}" title="C${j+1} · ${c.count} kecamatan"></span>`).join("")}</div>
      <div class="counts">${model.clusters.map((c,j)=>`<div class="tag" style="${tone(j)}"><span class="dot"></span>C${j+1} <b>${c.count}</b> <small>${fmt(+(c.count*100/records.length).toFixed(1))}%</small></div>`).join("")}</div>
      ${single.length ? `<p class="notice">Klaster beranggota tunggal · ${single.join(", ")}. Periksa ukuran kelompok saat membandingkan skor.</p>` : ""}`;
    $("protocol").textContent = `Setiap K diuji ${model.runs} kali dengan seed 42–${41+model.runs}, masing-masing 32 inisialisasi K-Means++. ARI dirata-ratakan dari ${model.runs*(model.runs-1)/2} pasang hasil. Skor lain dan peta memakai seed 42. Evaluasi ini mengukur kualitas pengelompokan tanpa label acuan.`;
    for (const n of options) $("elbow-"+n).hidden = n !== k;
  }
  function switchPanel(testing) {
    $("testing").setAttribute("aria-pressed", testing);
    $("classification").setAttribute("aria-pressed", !testing);
    $("mapPage").hidden = testing;
    $("evaluation").hidden = !testing;
    if (testing) { hideTip(); showEvaluation(); }
    else draw();
    updateDownload();
  }
  $("testing").onclick = () => switchPanel(true);
  $("classification").onclick = () => switchPanel(false);
  function updateDownload() {
    const testing = !$("evaluation").hidden;
    $("download").disabled = !testing && !visible.size;
    $("download").title = testing ? "Unduh CSV hasil pengujian K-Means" :
      `Unduh CSV untuk ${visible.size} kecamatan sesuai filter`;
    $("download").setAttribute("aria-label", $("download").title);
    $("download").querySelector("span").textContent = testing ? "Unduh hasil uji" : "Unduh CSV";
  }


  function refresh() {
    const model = models[k];
    $("score").textContent = fmt(model.silhouette);
    $("subtitle").textContent = `K-Means · ${diseases.length} penyakit · ${total} kasus`;
    $("groups").innerHTML = model.clusters.map((c,j) =>
      `<button class="group" aria-pressed="${group===j}" style="${tone(j)}" title="${profile(j)}">${tag(j)}<b>${c.count}</b></button>`).join("");
    $("groups").querySelectorAll("button").forEach((btn,j) => {
      btn.onclick = () => { group = group === j ? null : j; refresh(); };
    });
    $("keys").innerHTML = model.clusters.map((c,j) =>
      `<div class="key" style="${tone(j)}"><span class="dot"></span>C${j+1} · ${profile(j)}</div>`).join("");
    updateList();
  }

  function updateList() {
    const term = clean($("query").value);
    const city = $("city").value;
    const ids = records.map((r,i) => i).filter(i =>
      (group === null || label(i) === group) && (!city || records[i].city === city) &&
      clean(records[i].name).includes(term));
    ids.sort((a,b) => (records[b].total-records[a].total) * (descending ? 1 : -1));
    visible = new Set(ids);
    updateDownload();
    if (!$("evaluation").hidden) showEvaluation();
    $("shown").textContent = `${ids.length} dari ${records.length} kecamatan`;
    $("list").innerHTML = ids.map(i => {
      const r = records[i];
      return `<button data-id="${i}" class="row" style="${tone(label(i))}" title="Klaster ${label(i)+1}">
        <span class="dot"></span><span class="location">${escape(r.name)}<small>${escape(r.city)} · C${label(i)+1}</small></span>
        <span class="value">${fmt(r.total)}</span><i>${icon("right")}</i></button>`;
    }).join("") || '<p class="empty">Tidak ada kecamatan yang cocok.<br><button id="clear">Hapus filter</button></p>';
    $("list").scrollTop = 0;
    if ($("clear")) $("clear").onclick = clearFilters;
    $("list").querySelectorAll(".row").forEach(btn => {
      const i = +btn.dataset.id;
      btn.onclick = () => detail(i);
      btn.onmouseenter = () => $("area"+i)?.classList.add("hover");
      btn.onmouseleave = () => $("area"+i)?.classList.remove("hover");
    });
    if (ids.length && ids.every(i => isIsland(i) !== islands)) setMode(!islands);
    else if (width && ids.length && !ids.some(inView)) fit();
    else draw();
  }
  function clearFilters() {
    group = null;
    $("query").value = $("city").value = "";
    refresh();
  }
  $("sort").onclick = () => {
    descending = !descending;
    $("sort").querySelector("i").style.transform = descending ? "" : "rotate(180deg)";
    updateList();
  };
  $("query").oninput = updateList;
  $("filter").onclick = () => {
    $("city").hidden = !$("city").hidden;
    $("filter").setAttribute("aria-expanded", !$("city").hidden);
    if ($("city").hidden) { $("city").value = ""; updateList(); }
  };
  $("city").onchange = updateList;
  $("k").onchange = () => { k = +$("k").value; group = null; refresh(); };

  function detail(i) {
    const r = records[i];
    selected = i;
    hideTip();
    const high = diseases.filter((_,d) => r.cases[d] > 0 && r.cases[d] >= p75[d]);
    const rows = diseases.map((d,j) => j).sort((a,b) => r.cases[b]-r.cases[a]).map(j =>
      `<div class="barline"><span>${diseases[j]}</span><b>${fmt(r.cases[j])}</b></div>
       <div class="track"><div style="width:${r.cases[j]*100/Math.max(1,...r.cases)}%"></div></div>`).join("");
    $("overview").hidden = true;
    updateDownload();
    $("detail").hidden = false;
    $("detail").innerHTML = `<button id="back">${icon("back")} Semua kecamatan</button>
      <h2>${escape(r.name)}</h2><p>${escape(r.city)} · ${year}</p>${tag(label(i))}
      <p>${profile(label(i))} · ${models[k].clusters[label(i)].count} kecamatan</p>
      <div class="sum"><b>${fmt(r.total)}</b> kasus tercatat</div>
      <h3>Kasus per penyakit</h3>${rows}
      <h3>Indikator menonjol</h3><p class="note">${high.length ? high.join(", ") : "Tidak ada indikator yang mencapai ambang."}</p>
      <p>Jumlah positif yang mencapai persentil ke-75 atau lebih untuk penyakit yang sama di seluruh kecamatan. Ambang ini bersifat eksploratif.</p>`;
    $("detail").scrollTop = 0;
    $("back").onclick = closeDetail;
    if (isIsland(i) !== islands) setMode(isIsland(i));
    else if (!inView(i)) fit();
    else draw();
  }
  function closeDetail() {
    selected = null;
    $("overview").hidden = false;
    updateDownload();
    $("detail").hidden = true;
    draw();
  }
  $("method").onclick = () => {
    const model = models[k];
    const rows = diseases.map((name,j) =>
      `<tr><td>${name}</td>${model.clusters.map(c=>`<td>${fmt(c.mean[j])}</td>`).join("")}</tr>`).join("");
    $("description").innerHTML = `<p>Analisis ${records.length} kecamatan pada ${year} menggunakan jumlah kasus mentah. Setiap penyakit distandardisasi dengan skor z, lalu dikelompokkan menggunakan K-Means++ dengan 32 inisialisasi.</p>
      <p>Klaster diurutkan menurut rata-rata skor z centroid. Legenda menyebut indikator dengan skor z centroid tertinggi, atau menandai kelompok yang seluruh indikatornya setara atau di bawah rata-rata.</p>
      <p class="note">Hasil menunjukkan kemiripan profil kasus tercatat. Data belum disesuaikan dengan jumlah penduduk. Hasil ini tidak mengukur risiko individu atau meramalkan wabah.</p>
      <h3>Rata-rata kasus per kecamatan</h3>
      <table><thead><tr><th>Penyakit</th>${model.clusters.map((_,j)=>`<th>C${j+1}</th>`).join("")}</tr></thead><tbody>${rows}</tbody></table>
      <h3>Silhouette · ${fmt(model.silhouette)}</h3>
      <p>Skor mendekati 1 menunjukkan kelompok lebih terpisah. Perhatikan ukuran kelompok saat membandingkan K. Klaster berisi satu kecamatan mendapat skor individu 0.</p>`;
    $("about").showModal();
  };
  $("close").onclick = () => $("about").close();
  $("download").onclick = () => {
    const testing = !$("evaluation").hidden;
    const rows = testing ? [["Tahun","K","Silhouette","Davies-Bouldin","ARI","SSE","Jumlah seed","Ukuran klaster"],
      ...options.map(n => {
        const m = models[n];
        return [year,n,m.silhouette,m.dbi,m.ari,m.inertia,m.runs,m.clusters.map(c=>c.count).join(" / ")];
      })] : [["Tahun","Wilayah","Kecamatan","Klaster","Profil klaster","Kasus",...diseases],
      ...records.flatMap((r,i) => visible.has(i)
        ? [[year,r.city,r.name,label(i)+1,profile(label(i)),r.total,...r.cases]] : [])];
    saveCsv(rows, testing ? `pengujian-kmeans-${year}.csv` : `klasifikasi-jakarta-${year}-k${k}.csv`);
  };
  function saveCsv(rows, filename) {
    const csv = rows.map(row => row.map(v => '"' + String(v).replaceAll('"','""') + '"').join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Peta Web Mercator. Koordinat dunia dalam piksel pada zoom 0.
  const canvas = $("canvas");
  const isIsland = i => records[i].geometry.type === "Point";
  const project = ([lon,lat]) => [(lon+180)*256/360,
    128*(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)];
  const paths = records.map(({geometry:g}) => {
    if (g.type === "Point") return [[project(g.coordinates)]];
    const rings = g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
    return rings.map(ring => ring.map(project));
  });
  function bounds(points) {
    const x = points.map(p=>p[0]), y = points.map(p=>p[1]);
    return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
  }
  // Pilih titik label pada irisan horizontal di dalam poligon.
  function labelPositions(ring) {
    if (ring.length === 1) return ring;
    const [,top,,bottom] = bounds(ring);
    const candidates = [];
    for (let t=0.24; t<=0.77; t+=0.065) {
      const y = top+(bottom-top)*t, xs = [];
      for (let i=1; i<ring.length; i++) {
        const [x0,y0] = ring[i-1], [x1,y1] = ring[i];
        if ((y0>y) !== (y1>y)) xs.push(x0+(x1-x0)*(y-y0)/(y1-y0));
      }
      xs.sort((a,b)=>a-b);
      for (let i=1; i<xs.length; i+=2) {
        const point = [(xs[i]+xs[i-1])/2,y];
        // Utamakan titik yang jauh dari tepi supaya nama tidak keluar wilayah.
        const distance = Math.min(...ring.slice(1).map(([x1,y1],j) => {
          const [x0,y0] = ring[j], dx=x1-x0, dy=y1-y0;
          const u = Math.max(0,Math.min(1,((point[0]-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy||1)));
          return Math.hypot(point[0]-x0-u*dx,y-y0-u*dy);
        }));
        candidates.push({point,score:distance*(1-Math.abs(.5-t))});
      }
    }
    return candidates.sort((a,b) => b.score-a.score).map(c => c.point);
  }
  const positions = paths.map(rings => labelPositions(rings[0]));
  const anchors = positions.map(options => options[0]);
  const lines = data.lines.map(line => line.map(project));
  let cx, cy, zoom, islands = false, width, height;
  const screen = ([x,y]) => [(x-cx)*2**zoom+width/2,(y-cy)*2**zoom+height/2];
  const inView = i => {
    const [x,y] = screen(anchors[i]);
    return x>30 && x<width-30 && y>60 && y<height-40;
  };
  function fit() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    if (!width || !height) return;
    const points = paths.filter((_,i) => isIsland(i) === islands).flat(2);
    const [left,top,right,bottom] = bounds(points);
    const w = Math.max(width-46,100), h = Math.max(height-(smallScreen.matches?90:125),90);
    zoom = Math.log2(Math.min(w/(right-left),h/(bottom-top)));
    cx=(left+right)/2; cy=(top+bottom)/2-10/2**zoom;
    if (visible) draw();
  }
  function setMode(value) {
    islands = value;
    $("land").setAttribute("aria-pressed", !value);
    $("islands").setAttribute("aria-pressed", value);
    if (selected !== null && isIsland(selected) !== islands) closeDetail();
    fit();
  }
  function changeZoom(next, x=width/2, y=height/2) {
    next = Math.min(17,Math.max(8,next));
    cx += (x-width/2)*(2**(-zoom)-2**(-next));
    cy += (y-height/2)*(2**(-zoom)-2**(-next));
    zoom = next;
    draw();
  }

  // Hanya minta tile yang terlihat. Pertahankan elemen yang masih dalam layar.
  const tiles = new Map();
  function renderTiles() {
    const z = Math.round(zoom), size = 256*2**(zoom-z);
    const left = cx*2**z/256 - width/(2*size), top = cy*2**z/256 - height/(2*size);
    const keep = new Set();
    if ($("basemap").checked) {
      for (let x=Math.floor(left); x<left+width/size; x++) {
        for (let y=Math.floor(top); y<top+height/size; y++) {
          if (x<0 || y<0 || x>=2**z || y>=2**z) continue;
          const id = `${z}/${x}/${y}`;
          keep.add(id);
          let img = tiles.get(id);
          if (!img) {
            img = new Image();
            img.alt = "";
            img.onload = () => { if (img.isConnected) $("offline").hidden = true; };
            img.onerror = () => {
              img.hidden = true;
              if (img.isConnected) $("offline").hidden = false;
            };
            img.src = `https://tile.openstreetmap.org/${id}.png`;
            tiles.set(id,img);
            $("tiles").appendChild(img);
          }
          img.style.cssText = `left:${(x-left)*size}px;top:${(y-top)*size}px;width:${size+.5}px;height:${size+.5}px`;
        }
      }
    } else $("offline").hidden = true;
    for (const [id,img] of tiles) if (!keep.has(id)) { img.remove(); tiles.delete(id); }
  }
  function path(line) {
    return "M"+line.map(p => screen(p).map(v => v.toFixed(2)).join(",")).join("L");
  }
  const rowFor = i => $("list").querySelector(`[data-id="${i}"]`);
  function hideTip() {
    $("tip").hidden = true;
    $("list").querySelector(".hover")?.classList.remove("hover");
  }
  function tooltip(i,evt) {
    if (evt.pointerType==="touch" || pointers.size) return;
    const r = records[i], tip = $("tip");
    const rect = canvas.getBoundingClientRect();
    if (tip.hidden) {
      tip.innerHTML = `<b>${escape(r.name)}</b><small>${escape(r.city)}</small>
        ${tag(label(i))}${fmt(r.total)} kasus`;
      tip.hidden = false;
      rowFor(i)?.classList.add("hover");
    }
    const x = evt.clientX-rect.left, y = evt.clientY-rect.top;
    tip.style.left = Math.max(5,x+tip.offsetWidth+18>width ? x-tip.offsetWidth-14 : x+14)+"px";
    tip.style.top = Math.max(5,Math.min(height-tip.offsetHeight-5,y-30))+"px";
  }
  function draw() {
    if (!width || !height) return;
    hideTip();
    renderTiles();
    const order = records.map((_,i)=>i).sort((a,b)=>
      Number(visible.has(a))-Number(visible.has(b)) || Number(a===selected)-Number(b===selected));
    let svg = "";
    for (const i of order) {
      const [x,y] = screen(anchors[i]);
      const cls = `area${visible.has(i)?"":" dim"}${selected===i?" selected":""}`;
      const attrs = `class="${cls}" fill="${colors[label(i)]}" id="area${i}" data-id="${i}"`;
      svg += isIsland(i) ? `<circle ${attrs} cx="${x}" cy="${y}" r="11"/>` :
        `<path ${attrs} fill-rule="evenodd" d="${paths[i].map(r=>path(r)+"Z").join("")}"/>`;
    }
    if ($("boundaries").checked) {
      svg += `<path d="${lines.map(path).join("")}" fill="none" stroke="#3e435e" stroke-width="1.1" stroke-dasharray="4 2" pointer-events="none"/>`;
    }
    if ($("names").checked) {
      const used = [];
      for (const i of order.reverse()) {
        if (!visible.has(i) && selected!==i) continue;
        const name = records[i].name, half = name.length*3.2;
        for (const point of positions[i]) {
          const [x,y] = screen(point);
          const textY = y + (isIsland(i) ? 28 : 4);
          if (x<half || x+half>width || textY<12 || textY>height-10) continue;
          if (used.some(([a,b,w])=>Math.abs(textY-b)<16 && Math.abs(x-a)<half+w+5)) continue;
          used.push([x,textY,half]);
          svg += `<text x="${x}" y="${textY}">${escape(name)}</text>`;
          break;
        }
      }
    }
    $("polygons").innerHTML = svg;
    $("polygons").querySelectorAll(".area").forEach(el => {
      const i = +el.dataset.id;
      el.onpointermove = evt => tooltip(i,evt);
      el.onpointerleave = hideTip;
    });
  }
  const pointers = new Map();
  let drag, scaleTimer;
  const midpoint = () => {
    const [a,b=a] = [...pointers.values()];
    return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1])];
  };
  canvas.onpointerdown = e => {
    if (e.button!==0) return;
    hideTip();
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    canvas.setPointerCapture(e.pointerId);
    drag = {start:midpoint(),id:pointers.size===1 ? e.target.dataset.id : undefined,
      moved:pointers.size>1,cx,cy,zoom};
  };
  canvas.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
    const [x,y,d] = midpoint(), [a,b,d0] = drag.start;
    if (!drag.moved && Math.hypot(x-a,y-b)<4) return;
    drag.moved = true;
    canvas.classList.add("drag");
    zoom = d0 ? Math.max(8,Math.min(17,drag.zoom+Math.log2(d/d0))) : drag.zoom;
    const rect = $("map").getBoundingClientRect();
    const px = a-rect.left-width/2, py = b-rect.top-height/2;
    cx = drag.cx + px/2**drag.zoom - (px+x-a)/2**zoom;
    cy = drag.cy + py/2**drag.zoom - (py+y-b)/2**zoom;
    const dx = (drag.cx-cx)*2**zoom, dy = (drag.cy-cy)*2**zoom;
    canvas.style.transform = `translate(${dx}px,${dy}px) scale(${2**(zoom-drag.zoom)})`;
  };
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (!pointers.has(e.pointerId)) return;
    pointers.clear();
    canvas.style.transform = "";
    canvas.classList.remove("drag");
    if (e.type==="pointerup" && !drag.moved && drag.id!==undefined) {
      if (!visible.has(+drag.id)) clearFilters();
      detail(+drag.id);
    }
    else draw();
  };
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    clearTimeout(scaleTimer);
    scaleTimer = setTimeout(() => changeZoom(zoom-Math.sign(e.deltaY)*.5,
      e.clientX-rect.left,e.clientY-rect.top),60);
  },{passive:false});
  $("plus").onclick = () => changeZoom(zoom+.75);
  $("minus").onclick = () => changeZoom(zoom-.75);
  $("reset").onclick = () => { closeDetail(); clearFilters(); setMode(false); };
  $("land").onclick = () => setMode(false);
  $("islands").onclick = () => setMode(true);
  $("layers").onclick = () => {
    $("layerbox").hidden = !$("layerbox").hidden;
    $("layers").setAttribute("aria-expanded", !$("layerbox").hidden);
  };
  for (const id of ["basemap","names","boundaries"]) $(id).onchange = draw;
  $("fold").onclick = () => {
    $("keys").hidden = !$("keys").hidden;
    $("fold").setAttribute("aria-expanded", !$("keys").hidden);
  };
  if (smallScreen.matches) $("fold").click();
  if (window.location?.hash === "#pengujian") $("evaluation").hidden = false;
  const openReport = !$("evaluation").hidden;
  if (openReport) {
    $("mapPage").hidden = true;
    $("testing").setAttribute("aria-pressed", true);
    $("classification").setAttribute("aria-pressed", false);
  }
  fit();
  refresh();
  const observer = new ResizeObserver(() => {
    if (!$("mapPage").hidden && (width!==canvas.clientWidth || height!==canvas.clientHeight)) fit();
  });
  observer.observe(canvas);
  return () => {observer.disconnect(); clearTimeout(scaleTimer);};
}
