
const $ = (id) => document.getElementById(id);
const el = (tag, texto, clase) => {
    const e = document.createElement(tag);
    if (texto != null) e.textContent = texto;
    if (clase) e.className = clase;
    return e;
};
const limpio = (s) =>
    (s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
const AREAS = [
    ["Solicitante y ubicación administrativa", [6, 3, 4, 5, 8]],
    ["El derecho", [1, 2, 12, 13, 32, 15, 11, 61]],
    ["Fuente de agua", [14, 16, 17, 18, 19]],
    ["Caudal y volumen", [33, 34, 35, 36, 37, 38, 39, 40]],
    ["Captación", [41, 42, 43, 44, 45, 46, 47, 52, 62, 66, 67]],
    ["Restitución", [48, 49, 50, 51, 53, 54, 55, 56]],
    ["Resolución e inscripción", [7, 8, 9, 10, 57, 58, 59, 60, 63, 64, 65]],
    ["Otros", [0]],
];
const GRUPOS = {
    "Solicitante y ubicación administrativa":
        "Quién pidió el derecho, dónde se registra y en qué fecha se resolvió o inscribió.",
    "El derecho": "Qué se autorizó y bajo qué condiciones.",
    "Fuente de agua": "De qué río, estero, lago o napa proviene el agua.",
    "Caudal y volumen": "Cuánta agua se autorizó.",
    Captación: "El lugar donde se toma el agua.",
    Restitución:
        "El lugar donde el agua vuelve al cauce, en derechos no consuntivos.",
    "Resolución e inscripción":
        "Los documentos legales que respaldan el derecho.",
    Otros: "Datos de orden del archivo.",
};
const UTM = "Coordenada en metros: indica la posición ";
const INFO = {
    2: "Correlativo que, al parecer, distingue las solicitudes de un mismo expediente. No es una cantidad de agua.",
    12: "Consuntivo: el agua se consume. No consuntivo: debe devolverse al cauce.",
    32: "Permanente o eventual indica la prioridad; continuo, discontinuo o alternado, en qué momentos se puede usar.",
    15: "Para qué se declaró que se usará el agua. Muchos registros no lo indican.",
    11: "Norma transitoria del Código de Aguas u otra vía especial por la que se reconoció el derecho, por ejemplo para regularizar usos antiguos.",
    36: "Caudal en l/s que debe quedar en el río para proteger el ecosistema.",
    38: "Partes en que se reparte el agua de un cauce entre sus usuarios. En este archivo vienen en 0.",
    39: "Partes en que se reparte el agua de una fuente entre sus usuarios. En este archivo vienen en 0.",
    41: UTM + "norte-sur.",
    42: UTM + "este-oeste.",
    43: "Franja de la Tierra usada por las coordenadas UTM. Aquí es 18 o 19.",
    44: "Modelo de referencia de la Tierra (año 1956, 1969 o 1984). Cambiarlo mueve el punto en el mapa.",
    10: "Fecha en que la Contraloría revisó y aprobó la legalidad de la resolución.",
    58: "Página del registro del Conservador de Bienes Raíces donde está inscrito.",
};
const MESES = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
];
const aviso = (p) =>
    p.ubicacion === "exacta"
        ? ""
        : (p.sin_ubicacion === "sin coordenada"
            ? "Coordenada vacía o cero"
            : p.sin_ubicacion === "sin datum o huso"
                ? "Coordenada sin datum o huso válido"
                : "Coordenada fuera del mapa") +
        (p.ubicacion === "comuna"
            ? ": punto referencial en la comuna, no en el río."
            : ": sin comuna, no aparece en el mapa.");
let datos, activa;
const mapa = new maplibregl.Map({
    container: "mapa",
    style: "https://tiles.openfreemap.org/styles/liberty",
    center: [-72.7, -39.9],
    zoom: 7.5,
});

function seleccionar(id, mover) {
    const i = lista.findIndex((f) => f.properties.id === id);
    if (i >= mostradas) mostrarMas(Math.ceil((i + 1) / PASO) * PASO);
    const li = $("r" + id);
    if (!li) return;
    activa?.classList.remove("activa");
    activa = li;
    li.classList.add("activa");
    li.scrollIntoView({ block: "center", inline: "center" });

    const g = datos.features[id].geometry;
    if (mover && g)
        mapa.easeTo({
            center: g.coordinates,
            zoom: Math.max(mapa.getZoom(), 12),
            duration: 800,
        });
}

function analogia(q) {
    if (!q) return "";
    const n = (x) => x.toLocaleString("es-CL", { maximumFractionDigits: 1 });
    const botella = q >= 1
        ? `llenar ${n(q)} botellas de 1 litro cada segundo`
        : `llenar una botella de 1 litro en ${n(1 / q)} segundos`;
    const min = 2500000 / q / 60; // piscina olímpica: 2,5 millones de litros
    const piscina = min < 60 ? `${n(min)} minutos`
        : min < 1440 ? `${n(min / 60)} horas`
            : `${n(min / 1440)} días`;
    return `Equivale a ${botella}. A ese ritmo, una piscina olímpica se llena en ${piscina}.`;
}

function detalle(p) {
    $("titulo").textContent = p.titular;
    const c = $("cuerpo");
    c.replaceChildren();
    const enviar = el("button", "Compartir", "primario");
    enviar.type = "button";
    enviar.onclick = () => compartir(p, enviar);
    c.append(enviar);

    if (p.caudal_ls) {
        let texto = analogia(p.caudal_ls);
        if (p.unidad === "m3/s" && !p.unidad_dudosa) {
            const n = (x) => Number(x).toLocaleString("es-CL", { maximumFractionDigits: 1 });
            texto = `${p.caudal_original.replace(/,0+$/, "")} m³/s son ${n(p.caudal_ls)} l/s. ${texto}`;
        }
        c.append(el("p", texto, "aviso"));
    }
    if (aviso(p)) c.append(el("p", aviso(p), "aviso"));
    if (p.unidad_dudosa)
        c.append(
            el(
                "p",
                "La unidad registrada parece errónea; para filtrar se trató como l/s. Por confirmar con la DGA.",
                "aviso",
            ),
        );
    const boton = el("button", "Ver caudal de enero a diciembre"),
        meses = el("section");
    boton.setAttribute("aria-expanded", "false");
    meses.hidden = true;
    meses.append(
        el(
            "h2",
            "Caudal concedido por mes (" + (p.unidad || "sin unidad") + ")",
        ),
        el(
            "p",
            "Es el máximo autorizado según el registro, no el agua realmente consumida. Barras más largas indican más caudal ese mes.",
            "s",
        ),
    );
    const v = MESES.map((_, i) => p.x[20 + i]),
        n = v.map(
            (t) => Number(String(t).replace(/\./g, "").replace(",", ".")) || 0,
        ),
        max = Math.max(...n);
    MESES.forEach((m, i) => {
        const f = el("div", null, "mes"),
            barra = el("i"),
            pista = el("span");
        barra.style.width = (max ? (100 * n[i]) / max : 0) + "%";
        pista.append(barra);
        f.append(el("span", m), pista, el("span", v[i] || "Sin dato"));
        meses.append(f);
    });
    boton.onclick = () => {
        meses.hidden = !meses.hidden;
        boton.setAttribute("aria-expanded", !meses.hidden);
        boton.textContent = meses.hidden
            ? "Ver caudal de enero a diciembre"
            : "Ocultar caudal mensual";
    };
    c.append(boton, meses);
    for (const [nombre, cols] of AREAS) {
        const s = el("section"),
            dl = el("dl");
        for (const i of cols) {
            const d = el("div"),
                dt = el("dt", datos.columnas[i]);
            d.append(dt, el("dd", p.x[i] || "Sin dato"));
            if (INFO[i]) {
                const b = el("button", "i", "info"),
                    t = el("dd", INFO[i], "ayuda");
                b.type = "button";
                t.hidden = true;
                b.setAttribute("aria-label", "Qué es " + datos.columnas[i]);
                b.setAttribute("aria-expanded", "false");
                b.onclick = () => {
                    t.hidden = !t.hidden;
                    b.setAttribute("aria-expanded", !t.hidden);
                };
                dt.append(b);
                d.append(t);
            }
            dl.append(d);
        }
        s.append(el("h2", nombre), el("p", GRUPOS[nombre], "s"), dl);
        c.append(s);
    }
    const a = el("a", "Ver datos originales en la DGA");
    a.href =
        "https://dga.mop.gob.cl/derechos-de-agua/derechos-registrados/";
    a.target = "_blank";
    a.rel = "noopener";
    c.append(a, el("p", "Última extracción: diciembre de 2026.", "s"));
    $("modal").showModal();
    $("modal").scrollTop = 0;
}

// Código estable del registro: no depende del orden de carga
function clave({ properties: p }) {
    const texto = [p.region, p.x[1], p.x[19], p.x[32], p.x[33], p.x[41], p.x[42]].join("|");
    let h = 2166136261;
    for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return (h >>> 0).toString(36);
}

async function compartir(p, boton) {
    const url = location.origin + location.pathname + "#r=" + clave(datos.features[p.id]);
    try {
        if (navigator.share) return await navigator.share({ title: "Cuenca Abierta: " + p.titular, url });
        await navigator.clipboard.writeText(url);
        boton.textContent = "Enlace copiado";
        setTimeout(() => (boton.textContent = "Compartir"), 2500);
    } catch (e) {
        if (e.name !== "AbortError") window.prompt("Copia este enlace:", url);
    }
}

function abrirEnlace() {
    if (!datos || !location.hash.startsWith("#r=")) return;
    const f = datos.features.find((f) => clave(f) === location.hash.slice(3));
    if (!f) {
        $("total").textContent = "No se encontró el registro de este enlace. Puede que los datos hayan cambiado.";
        return;
    }
    $("filtros").reset();
    setTimeout(() => {
        seleccionar(f.properties.id, true);
        detalle(f.properties);
    });
}

window.addEventListener("hashchange", abrirEnlace);


const PASO = 50;
let lista = [], mostradas = 0;

function crearTarjeta({ properties: p }) {
    const li = el("li", null, p.tipo === "Consuntivo" ? "consumo" : ""),
        b = el("button", "Inspeccionar");
    li.id = "r" + p.id;
    li.tabIndex = 0;
    li.append(
        el("strong", (p.caudal_original || "Sin dato") + " " + p.unidad + (p.unidad_dudosa ? " *" : ""), "q"),
        el("span", p.titular, "n"),
        el("span", (p.cauce || "Cauce sin nombre") + ". " + p.tipo + ". " + p.ejercicio, "s"),
    );
    if (aviso(p)) li.append(el("span", aviso(p), "s aviso"));
    const c = el("button", "Compartir"), botones = el("div", null, "botones");
    c.onclick = (e) => {
        e.stopPropagation();
        compartir(p, c);
    };
    botones.append(b, c);
    li.append(botones);
    li.onclick = () => seleccionar(p.id, true);
    li.onkeydown = (e) => {
        if (e.key === "Enter" && e.target === li) seleccionar(p.id, true);
    };
    b.onclick = (e) => {
        e.stopPropagation();
        seleccionar(p.id);
        detalle(p);
    };
    return li;
}

function mostrarMas(hasta = mostradas + PASO) {
    const t = $("tarjetas");
    t.querySelector(".mas")?.remove();
    const nuevas = lista.slice(mostradas, hasta).map(crearTarjeta);
    t.append(...nuevas);
    mostradas += nuevas.length;
    const quedan = lista.length - mostradas;
    if (quedan) {
        const li = el("li", null, "mas"),
            b = el("button", `Ver más (quedan ${quedan.toLocaleString("es-CL")})`);
        b.onclick = () => {
            const primera = mostradas;
            mostrarMas();
            $("r" + lista[primera].properties.id).focus({ preventScroll: true });
        };
        li.append(b);
        t.append(li);
    }
}

function filtrar() {
    if (!datos) return;
    const v = (id) => $(id).value,
        q = limpio(v("cauce").trim());
    const sel = datos.features
        .filter(
            ({ properties: p }) =>
                (!v("region") || p.region === v("region")) &&
                (!v("comuna") || limpio(p.comuna) === v("comuna")) &&
                (!v("empresa") || p.titular === v("empresa")) &&
                (!v("ejercicio") || p.ejercicio === v("ejercicio")) &&
                (!v("cuenca") || p.cuenca === v("cuenca")) &&
                (!v("tipo") || p.tipo === v("tipo")) &&
                p.empresa_max_ls >= Number(v("minimo")) &&
                (!q ||
                    limpio([p.titular, p.cauce, p.comuna].join(" ")).includes(q)),
        )
        .sort(
            ({ properties: a }, { properties: b }) =>
                b.empresa_max_ls - a.empresa_max_ls ||
                a.titular.localeCompare(b.titular) ||
                b.caudal_ls - a.caudal_ls,
        );
    const enMapa = sel.filter((f) => f.geometry);
    mapa
        .getSource("derechos")
        .setData({ type: "FeatureCollection", features: enMapa });
    lista = sel;
    mostradas = 0;
    $("tarjetas").replaceChildren();
    mostrarMas();
    activa = null;
    $("tarjetas").scrollLeft = 0;
    $("tarjetas").scrollTop = 0;
    $("total").textContent = sel.length
        ? sel.length +
        " registros de " +
        new Set(sel.map((f) => f.properties.titular)).size +
        " empresas"
        : "Sin resultados. Quita algún filtro.";
    if (enMapa.length) {
        const b = new maplibregl.LngLatBounds();
        enMapa.forEach((f) => b.extend(f.geometry.coordinates));
        mapa.fitBounds(b, { padding: 30, maxZoom: 12 });
    }
}

$("ver").onclick = () => {
    $("ver").setAttribute(
        "aria-expanded",
        $("filtros").classList.toggle("abierto"),
    );
    mapa.resize();
};
$("cerrar").onclick = () => $("modal").close();

const REGIONES = ["arica","tarapaca", "antofagasta","atacama","coquimbo","valparaiso",
    "metropolitana","ohiggins", "maule", "biobio", "nuble", "araucania",
    "los_rios", "los_lagos", "aysen", "magallanes"];

async function cargarDatos() {
    $("total").textContent = "Cargando registros…";
    try {
        const archivos = await Promise.all(
            REGIONES.map(async (region) => {
                const r = await fetch(`regiones/derechos_${region}.geojson`);
                if (!r.ok) throw new Error(r.status);
                const json = await r.json();
                json.features.forEach((f) => (f.properties.region = region));
                return json;
            }),
        );
        datos = {
            type: "FeatureCollection",
            columnas: archivos[0].columnas,
            features: archivos.flatMap((a) => a.features),
        };
    } catch (e) {
        $("total").textContent = "No se pudieron cargar los datos.";
        return;
    }
    datos.features.forEach((f, i) => (f.properties.id = i));
    const nombres = new Map();
    for (const { properties: p } of datos.features) {
        const clave = limpio(p.cuenca).replace(/^(cuenca )?(del? )?(rio )?/, "").replace(/\s+/g, "");
        if (!nombres.has(clave)) nombres.set(clave, p.cuenca);
        p.cuenca = nombres.get(clave);
    }
    for (const [id, campo] of [
        ["empresa", "titular"],
        ["ejercicio", "ejercicio"],
        ["cuenca", "cuenca"],
    ]) {
        $(id).length = 1; // deja solo "Todas/Todos"
        for (const o of [...new Set(datos.features.map((f) => f.properties[campo]).filter(Boolean))].sort())
            $(id).add(new Option(o, o));
    }
    // Comunas sin repetir por mayúsculas o tildes
    const comunas = new Map(datos.features.filter((f) => f.properties.comuna)
        .map((f) => [limpio(f.properties.comuna), f.properties.comuna]));
    $("comuna").length = 1;
    for (const [valor, nombre] of [...comunas].sort((a, b) => a[0].localeCompare(b[0])))
        $("comuna").add(new Option(nombre, valor));
    // Llegada desde la portada: visor.html#comuna=Nombre
    if (location.hash.startsWith("#comuna=")) {
        const pedida = limpio(decodeURIComponent(location.hash.slice(8)));
        if (comunas.has(pedida)) {
            $("comuna").value = pedida;
            $("minimo").value = "0"; // mostrar las mismas empresas que la portada
        }
    }
    filtrar();
    abrirEnlace();
}

mapa.on("load", () => {
    mapa.addSource("derechos", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterRadius: 40,
        clusterMaxZoom: 11,
    });
    mapa.addLayer({
        id: "grupos",
        type: "circle",
        source: "derechos",
        filter: ["has", "point_count"],
        paint: {
            "circle-color": "#0f4c5c",
            "circle-radius": ["step", ["get", "point_count"], 16, 50, 22],
            "circle-stroke-width": 2,
            "circle-stroke-color": "#fff",
        },
    });
    mapa.addLayer({
        id: "cuantos",
        type: "symbol",
        source: "derechos",
        filter: ["has", "point_count"],
        layout: {
            "text-field": ["get", "point_count_abbreviated"],
            "text-font": ["Noto Sans Regular"],
            "text-size": 13,
        },
        paint: { "text-color": "#fff" },
    });
    mapa.addLayer({
        id: "puntos",
        type: "circle",
        source: "derechos",
        filter: ["!", ["has", "point_count"]],
        paint: {
            "circle-radius": 9,
            "circle-stroke-width": 3,
            "circle-stroke-color": [
                "case",
                ["==", ["get", "ubicacion"], "comuna"],
                "#555555",
                ["==", ["get", "tipo"], "Consuntivo"],
                "#3d2000",
                "#ffffff",
            ],
            "circle-color": [
                "case",
                ["==", ["get", "ubicacion"], "comuna"],
                "#ffffff",
                ["==", ["get", "tipo"], "Consuntivo"],
                "#ffc266",
                "#083642",
            ],
        },
    });
    let turno = 0;
    mapa.on("click", "puntos", (e) => {
        const ids = [...new Set(e.features.map((f) => f.properties.id))];
        seleccionar(ids[turno++ % ids.length]);
    });
    mapa.on("click", "grupos", async (e) => {
        const f = e.features[0];
        mapa.easeTo({
            center: f.geometry.coordinates,
            zoom: await mapa
                .getSource("derechos")
                .getClusterExpansionZoom(f.properties.cluster_id),
        });
    });
    $("filtros").onsubmit = (e) => {
        e.preventDefault();
        filtrar();
        abrirEnlace();
        $("filtros").classList.remove("abierto");
        $("ver").setAttribute("aria-expanded", "false");
        mapa.resize();
    };
    $("filtros").onreset = () => setTimeout(filtrar);
    cargarDatos();
});


function resumen() {
    if (!datos) return;
    const grupos = Map.groupBy(lista, (f) => f.properties.cuenca || "Sin cuenca indicada");
    const cuerpo = $("resumen-cuerpo");
    cuerpo.replaceChildren(el("p", "Según los filtros activos. Solo incluye las empresas que muestra esta web.", "s"));
    for (const [cuenca, registros] of [...grupos].sort((a, b) => b[1].length - a[1].length)) {
        const porEmpresa = Map.groupBy(registros, (f) => f.properties.titular);
        const consuntivos = registros.filter((f) => f.properties.tipo === "Consuntivo").length;
        const principales = [...porEmpresa].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
        const s = el("section");
        s.append(
            el("h2", cuenca),
            el("p", `Empresas: ${porEmpresa.size}. Registros: ${registros.length} (consuntivos: ${consuntivos}; no consuntivos u otros: ${registros.length - consuntivos}).`),
            el("p", "Con más registros: " + principales.map(([n, r]) => `${n} (${r.length})`).join(", ") + ".", "s"),
        );
        if (cuenca !== "Sin cuenca indicada") {
            const b = el("button", "Ver en el mapa");
            b.onclick = () => {
                $("cuenca").value = cuenca;
                $("resumen").close();
                filtrar();
                abrirEnlace();
            };
            s.append(b);
        }
        cuerpo.append(s);
    }
    $("resumen").showModal();
}
$("ver-resumen").onclick = resumen;
// Volver a la portada, con la comuna que esté filtrada
$("volver").onclick = () => {
    const c = $("comuna").selectedOptions[0];
    location.href = c?.value ? "index.html#comuna=" + encodeURIComponent(c.text) : "index.html";
};
