const RADIO = 25; // km
const $ = (id) => document.getElementById(id);
const nodo = (tag, texto) => { const e = document.createElement(tag); e.textContent = texto ?? ""; return e; };
const limpio = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const num = (n) => n.toLocaleString("es-CL", { maximumFractionDigits: 0 });
const REGIONES = "arica tarapaca antofagasta atacama coquimbo valparaiso metropolitana ohiggins maule nuble biobio araucania los_rios los_lagos aysen magallanes".split(" ");
let puntos = [];
const comunas = new Map();

// Distancia en km, este y norte desde el centro (aproximación suficiente para 25 km)
const delta = ([lon, lat], [lon0, lat0]) => [(lon - lon0) * 111.32 * Math.cos(lat0 * Math.PI / 180), (lat - lat0) * 110.57];

// Un enlace mal escrito no debe romper la página
function comunaDelEnlace() {
    try { return limpio(decodeURIComponent(location.hash.slice(8)).slice(0, 60)); }
    catch { return ""; }
}

async function cargar() {
    const datos = await Promise.all(REGIONES.map(async (r) => {
        const res = await fetch(`regiones/derechos_${r}.geojson`);
        if (!res.ok) throw new Error(r);
        return (await res.json()).features;
    }));
    puntos = datos.flat();
    for (const { properties: p, geometry: g } of puntos) {
        if (!p.comuna || !g) continue;
        const k = limpio(p.comuna);
        const c = comunas.get(k) || { nombre: p.comuna, centro: null, lon: [], lat: [] };
        // Los registros ubicados "en la comuna" ya apuntan a la cabecera
        if (p.ubicacion === "comuna") c.centro = g.coordinates;
        c.lon.push(g.coordinates[0]); c.lat.push(g.coordinates[1]);
        comunas.set(k, c);
    }
    const mediana = (a) => a.sort((x, y) => x - y)[a.length >> 1];
    for (const c of comunas.values()) c.aprox = !c.centro, c.centro ||= [mediana(c.lon), mediana(c.lat)];
    $("estado").textContent = "";
    if (location.hash.startsWith("#comuna=")) {
        // Regreso desde el visor: se muestra de nuevo el resumen de esa comuna
        const c = comunas.get(comunaDelEnlace());
        if (c) return elegir(c), consultar(c);
    }
    if (campo.value || document.activeElement === campo) campo.oninput();
}

function topDiez(id, filas, tipo) {
    const emp = new Map();
    for (const { p, km } of filas) {
        if (p.tipo !== tipo || p.unidad_dudosa || !p.caudal_ls) continue;
        const e = emp.get(p.titular) || { q: 0, km: Infinity, ref: "" };
        e.q += p.caudal_ls;
        if (km < e.km) e.km = km, e.ref = `${p.cauce || "Cauce sin dato"}, ${p.comuna || "comuna sin dato"}`;
        emp.set(p.titular, e);
    }
    const orden = [...emp].sort((a, b) => b[1].q - a[1].q);
    $(id).replaceChildren(...orden.map(([nombre, e]) => {
        const li = nodo("li");
        li.append(nodo("b", nombre), nodo("span", `${num(e.q)} l/s en total`), nodo("br"), nodo("small", `Punto más cercano: ${e.ref}, a ${num(e.km)} km`));
        return li;
    }));
    const items = [...$(id).children], boton = $(id + "-mas");
    let todas = false;
    const pintar = () => {
        items.forEach((li, i) => li.hidden = !todas && i >= 10);
        boton.textContent = todas ? "Ver solo las 10 primeras" : `Ver todas las empresas (${items.length})`;
        boton.setAttribute("aria-expanded", todas);
    };
    boton.hidden = items.length <= 10;
    boton.onclick = () => { todas = !todas; pintar(); };
    pintar();
    if (!orden.length) $(id).append(nodo("p", `No hay registros de este tipo a ${RADIO} km.`));
}

function sinUbicacion(registros) {
    const emp = new Map();
    for (const p of registros) {
        const e = emp.get(p.titular) || { "No Consuntivo": 0, Consuntivo: 0, cauces: new Set() };
        if (!p.unidad_dudosa) e[p.tipo] += p.caudal_ls || 0;
        if (p.cauce) e.cauces.add(p.cauce);
        emp.set(p.titular, e);
    }
    const total = (e) => e["No Consuntivo"] + e.Consuntivo;
    $("sueltos").replaceChildren(...[...emp].sort((a, b) => total(b[1]) - total(a[1])).map(([nombre, e]) => {
        const li = nodo("li");
        const caudal = ["No Consuntivo", "Consuntivo"].filter((t) => e[t]).map((t) => `${num(e[t])} l/s ${t.toLowerCase()}`).join(" y ");
        li.append(nodo("b", nombre), nodo("span", caudal || "Caudal sin dato confiable"), nodo("br"), nodo("small", [...e.cauces].join(", ") || "Cauce sin dato"));
        return li;
    }));
    $("sinpunto").hidden = !emp.size;
}

const enlaceVisor = (c) => c ? `visor.html#comuna=${encodeURIComponent(c.nombre)}` : "visor.html";

let organizaciones = [];
const listoOrgs = fetch("organizaciones.json").then((r) => r.ok ? r.json() : Promise.reject())
    .then((d) => organizaciones = d).catch(() => organizaciones = null);

async function mostrarOrgs(c) {
    await listoOrgs;
    const item = (o) => {
        const li = nodo("li"), seguro = /^https:\/\//i.test(o.fuente);
        const a = nodo(seguro ? "a" : "span", seguro ? "Ver fuente" : "Sin enlace");
        if (seguro) a.href = o.fuente, a.target = "_blank", a.rel = "noopener noreferrer";
        li.append(nodo("b", o.nombre), nodo("span", o.que), nodo("br"),
            nodo("small", `${o.comunas.join(", ") || "Todo Chile"}. ${o.anio ? `Referencia de ${o.anio}. ` : "Referencia sin fecha. "}`), a);
        return li;
    };
    const cerca = (o) => o.comunas.some((n) => {
        if (limpio(n) === limpio(c.nombre)) return true;
        const otra = comunas.get(limpio(n));
        return otra && Math.hypot(...delta(otra.centro, c.centro)) <= RADIO;
    });
    const poner = (id, lista, vacio) => $(id).replaceChildren(...(lista.length ? lista.map(item) : [nodo("li", vacio)]));
    const error = "No se pudo cargar la lista de organizaciones.";
    poner("org-cerca", (organizaciones || []).filter(cerca), organizaciones ? "Aún no tenemos organizaciones registradas cerca de tu comuna." : error);
    poner("org-pais", (organizaciones || []).filter((o) => !o.comunas.length), organizaciones ? "Sin registros." : error);
}

function consultar(c) {
    mostrarOrgs(c);
    const filas = [];
    const sueltos = [];
    for (const { properties: p, geometry: g } of puntos) {
        if (p.ubicacion !== "exacta") { if (limpio(p.comuna) === limpio(c.nombre)) sueltos.push(p); continue; }
        const [x, y] = delta(g.coordinates, c.centro), km = Math.hypot(x, y);
        if (km <= RADIO) filas.push({ p, x, y, km });
    }
    filas.sort((a, b) => a.km - b.km);
    document.querySelector(".nombre").textContent = c.nombre + (c.aprox ? " (centro aproximado)" : "");
    // Sin etiquetas que no son nombres y sin repetir por mayúsculas o tildes
    const unicos = new Map();
    for (const { p } of filas) {
        const k = limpio(p.cauce);
        if (k && !/sin (nombre|informacion|estudiar)|^acuifero$/.test(k) && !unicos.has(k)) unicos.set(k, p.cauce);
    }
    const cauces = [...unicos.values()];
    $("cauces").replaceChildren(...(cauces.length ? cauces : ["Sin cauces con nombre registrados"]).map((n) => nodo("span", n)));
    $("total").textContent = new Set(filas.map((f) => f.p.titular)).size;
    $("fuera").textContent = sueltos.length ? "Los registros sin ubicación exacta de la comuna van en una lista aparte, más abajo." : "";
    sinUbicacion(sueltos);
    $("mini").innerHTML = '<circle r="25" fill="none" stroke="var(--a)" stroke-dasharray="1 1" stroke-width=".5"/><circle r="12.5" fill="none" stroke="var(--a)" opacity=".3" stroke-width=".5"/>'
        + filas.map((f) => `<circle cx="${f.x.toFixed(1)}" cy="${(-f.y).toFixed(1)}" r="0.7" fill="var(${f.p.tipo === "Consuntivo" ? "--c" : "--a"})"/>`).join("")
        + '<circle r="1.2" fill="var(--t)"/>';
    topDiez("top-nc", filas, "No Consuntivo");
    topDiez("top-c", filas, "Consuntivo");
    $("ver").href = enlaceVisor(c);
    $("res").hidden = false;
    $("espera").hidden = true;
    $("rios").scrollIntoView({ behavior: "smooth" });
}

// Buscador de comunas: el botón solo se activa con una comuna elegida
const campo = $("comuna"), opciones = $("opciones");
let elegida = null, vistas = [], marcada = 0;

function cerrar() {
    opciones.hidden = true;
    campo.setAttribute("aria-expanded", "false");
    campo.removeAttribute("aria-activedescendant");
}
function elegir(c) {
    elegida = c;
    campo.value = c.nombre;
    $("buscar").disabled = false;
    $("directo").href = enlaceVisor(c);
    $("estado").textContent = "";
    cerrar();
}
function marcar(i) {
    marcada = (i + vistas.length) % vistas.length;
    [...opciones.children].forEach((li, n) => li.setAttribute("aria-selected", n === marcada));
    campo.setAttribute("aria-activedescendant", "op" + marcada);
    opciones.children[marcada].scrollIntoView({ block: "nearest" });
}
function sugerir() {
    if (!comunas.size) return; // todavía cargando
    const q = limpio(campo.value);
    // Primero las que empiezan con lo escrito, luego las que lo contienen
    vistas = [...comunas].filter(([k]) => k.includes(q))
        .sort(([a], [b]) => b.startsWith(q) - a.startsWith(q) || a.localeCompare(b))
        .map(([, c]) => c);
    opciones.replaceChildren(...vistas.map((c, i) => {
        const li = nodo("li", c.nombre);
        li.id = "op" + i;
        li.setAttribute("role", "option");
        li.onpointerdown = (e) => e.preventDefault(); // no quitar el foco del campo
        li.onclick = () => elegir(c);
        return li;
    }));
    $("estado").textContent = vistas.length ? "" : "Sin coincidencias. Solo aparecen las comunas que tienen registros.";
    if (!vistas.length) return cerrar();
    opciones.hidden = false;
    campo.setAttribute("aria-expanded", "true");
    marcar(0);
}

campo.oninput = () => {
    elegida = null;
    $("buscar").disabled = true;
    $("directo").href = enlaceVisor();
    $("res").hidden = true;
    $("espera").hidden = false;
    sugerir();
    // Nombre escrito completo: se selecciona solo, sin cerrar la lista si hay otras coincidencias
    const exacta = comunas.get(limpio(campo.value));
    if (exacta) elegida = exacta, $("buscar").disabled = false, $("directo").href = enlaceVisor(exacta);
};
campo.onfocus = () => { if (!elegida) sugerir(); };
campo.onblur = cerrar;
campo.onkeydown = (e) => {
    if (opciones.hidden) return;
    if (e.key === "ArrowDown") e.preventDefault(), marcar(marcada + 1);
    else if (e.key === "ArrowUp") e.preventDefault(), marcar(marcada - 1);
    else if (e.key === "Enter") e.preventDefault(), elegir(vistas[marcada]);
    else if (e.key === "Escape") cerrar();
};
$("f").onsubmit = (e) => {
    e.preventDefault();
    if (elegida) cerrar(), consultar(elegida);
};

// Lottie opcional: si el archivo no existe, queda el SVG
for (const d of document.querySelectorAll("[data-lottie]")) {
    if (!window.lottie || matchMedia("(prefers-reduced-motion: reduce)").matches) break;
    fetch(d.dataset.lottie).then((r) => r.ok ? r.json() : null).then((animationData) => {
        if (!animationData) return;
        d.replaceChildren();
        lottie.loadAnimation({ container: d, animationData, loop: true, autoplay: true });
    }).catch(() => {});
}

cargar().catch(() => { $("estado").textContent = "No se pudieron cargar los datos. Recarga la página."; });
