// ----------------------------------------------------------
// Dimensions responsive
// ----------------------------------------------------------
let width = window.innerWidth;
let height = window.innerHeight;

const svg = d3.select('#map')
  .attr('width', width - 20)
  .attr('height', height);

// ----------------------------------------------------------
// Normalisation des noms
// ----------------------------------------------------------
function normalizeName(name) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/['-]/g, " ")
    .replace(/[^a-z0-9\s]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

let lastRegionInfo = null;

// ----------------------------------------------------------
// Chart.js initialisation BAR CHART
// ----------------------------------------------------------
const regionTitle = document.getElementById('region-title');
const ctxBar = document.getElementById('barChart').getContext('2d');

let barChart = new Chart(ctxBar, {
  type: 'bar',
  data: {
    labels: [
      "Activité Urban","Activité Rural",
      "Chômage Urban","Chômage Rural",
      "Emploi Urban","Emploi Rural"
    ],
    datasets:[
      { label:"2023", backgroundColor:"blue", data:new Array(6).fill(0)},
      { label:"2024", backgroundColor:"purple", data:new Array(6).fill(0)}
    ]
  },
  options:{ responsive:true, scales:{ y:{ beginAtZero:true } } }
});

// ----------------------------------------------------------
// PIE CHART 3D (Highcharts)
// ----------------------------------------------------------
let pieMode = "normal";  // "normal" ou "total"

function drawPie3D(info) {

    let labels, values, colors;

    if (pieMode === "normal") {

        labels = [
            "Activité Urban","Activité Rural",
            "Chômage Urban","Chômage Rural",
            "Emploi Urban","Emploi Rural"
        ];

        values = [
            +info.Activity_2024_Urban, +info.Activity_2024_Rural,
            +info.Unemployment_2024_Urban, +info.Unemployment_2024_Rural,
            +info.Employment_2024_Urban, +info.Employment_2024_Rural
        ];

        // Couleurs Urban/Rural
        colors = ["#f88a04ff", "orange", "rgba(249, 6, 6, 1)", "rgba(244, 88, 88, 1)", "#008000", "#7FFF00",];

    } else {

        labels = ["Activité Total","Chômage Total","Emploi Total"];
        values = [
            +info.Activity_2024_Total,
            +info.Unemployment_2024_Total,
            +info.Employment_2024_Total
        ];

        // Couleurs spéciales Totaux
        colors = ["orange", "rgba(249, 6, 6, 1)", "#7FFF00"];
    }

    // Construit les données Highcharts
    const data = labels.map((label, i) => ({
        name: label,
        y: values[i],
        color: colors[i]
    }));

    Highcharts.chart('pie3D', {
        chart: {
            type: 'pie',
            backgroundColor: 'transparent',
            marginTop: 0, 
            options3d: {
                enabled: true,
                alpha: 55,
                beta: 0
            }
        },

        title: {
            text: pieMode === "normal" 
                ? "Répartition 2024 — Urban / Rural (3D)"
                : "Totaux 2024 — Activité / Chômage / Emploi (3D)"
        },

        plotOptions: {
          pie: {
            depth: 55,
            size: '60%',   // le diamètre du diagramme (default = 60%)
            allowPointSelect: true,
            cursor: 'pointer',
            dataLabels: {
              enabled: true,
              format: '{point.name}: {point.y}'
            }
          }
        },

        series: [{
            name: "Valeurs",
            data: data
        }]
    });
}

// ----------------------------------------------------------
// Chargement données + carte
// ----------------------------------------------------------
Promise.all([
  d3.json('https://cdn.jsdelivr.net/npm/morocco-map/data/regions.json'),
  d3.csv('datasocio.csv')
]).then(([geoData, csvData]) => {

  // --- Mapping CSV ---
  const dataMap = {};
  csvData.forEach(d => dataMap[normalizeName(d.region)] = d);

  // --- Echelle couleur population ---
  const populations = csvData.map(d => +d.Population_2024);

  const populationColor = d3.scaleSequential()
    .domain([d3.min(populations), d3.max(populations)])
    .interpolator(d3.interpolateYlOrRd);

  // --- Légende couleur ---
  const legendWidth = 20;
  const legendHeight = 250;
  const legendX = width - legendWidth - 90; 
  const legendY = height - legendHeight - 60; 
  
  const legendScale = d3.scaleLinear()
    .domain([d3.min(populations), d3.max(populations)])
    .range([legendHeight, 0]);

  const legendAxis = d3.axisRight(legendScale)
    .ticks(5)
    .tickFormat(d3.format(","));

  const legendGroup = svg.append("g")
    .attr("transform", `translate(${legendX}, ${legendY})`);

  const defs = svg.append("defs");
  const linearGradient = defs.append("linearGradient")
    .attr("id", "legend-gradient")
    .attr("x1", "0%").attr("y1", "100%")
    .attr("x2", "0%").attr("y2", "0%");

  linearGradient.append("stop")
    .attr("offset", "0%")
    .attr("stop-color", d3.interpolateYlOrRd(0));
  linearGradient.append("stop")
    .attr("offset", "100%")
    .attr("stop-color", d3.interpolateYlOrRd(1));

  legendGroup.append("rect")
    .attr("width", legendWidth)
    .attr("height", legendHeight)
    .style("fill", "url(#legend-gradient)");
  legendGroup.append("g")
    .attr("transform", `translate(${legendWidth},0)`)
    .call(legendAxis);
  
  legendGroup.append("text")
    .attr("x", 0)
    .attr("y", -5)
    .text("Population 2024") 
    .attr("font-size", 12)
    .attr("fill", "#000");


// --- Conversion TopoJSON ---
  const regions = topojson.feature(geoData, geoData.objects.regions);
  const projection = d3.geoMercator().fitSize([width, height], regions);
  const pathGenerator = d3.geoPath().projection(projection);

  const g = svg.append("g");

  // --- Zoom ---
  const zoom = d3.zoom()
    .scaleExtent([1, 8])
    .on("zoom", (e) => g.attr("transform", e.transform));
  svg.call(zoom);

  // ----------------------------------------------------------
  // Dessin des régions
  // ----------------------------------------------------------
  g.selectAll('path.region')
    .data(regions.features)
    .enter()
    .append('path')
    .attr('class', 'region')
    .attr('d', pathGenerator)
    .attr('stroke', '#333')
    .attr('fill', d => {
        const key = normalizeName(d.properties['name:en']);
        const info = dataMap[key];
        if (!info) return "#ccc";
        return populationColor(+info.Population_2024);
    })
    .on('click', function(event, d){
      const regionName = d.properties['name:en'];
      const key = normalizeName(regionName);
      const info = dataMap[key];
      if(!info) return;

      lastRegionInfo = info;
      regionTitle.textContent = regionName;

      // --- PIE 3D ---
      drawPie3D(info);

      // --- BAR CHART ---
      barChart.data.datasets[0].data = [
        +info.Activity_2023_Urban, +info.Activity_2023_Rural,
        +info.Unemployment_2023_Urban, +info.Unemployment_2023_Rural,
        +info.Employment_2023_Urban, +info.Employment_2023_Rural
      ];

      barChart.data.datasets[1].data = [
        +info.Activity_2024_Urban, +info.Activity_2024_Rural,
        +info.Unemployment_2024_Urban, +info.Unemployment_2024_Rural,
        +info.Employment_2024_Urban, +info.Employment_2024_Rural
      ];
      barChart.update();
    });

  // ----------------------------------------------------------
  // Labels centrés
  // ----------------------------------------------------------
  g.selectAll('text.region-label')
    .data(regions.features)
    .enter()
    .append('text')
    .attr('class', 'region-label')
    .attr('x', d => pathGenerator.centroid(d)[0])
    .attr('y', d => pathGenerator.centroid(d)[1])
    .attr('text-anchor', 'middle')
    .attr('font-size', '12px')
    .attr('fill', '#000')
    .attr('pointer-events', 'none')
    .each(function(d){
        const key = normalizeName(d.properties['name:en']);
        const info = dataMap[key];
        if(!info) return;

        const [cx, cy] = pathGenerator.centroid(d);
        const text = d3.select(this);

        text.append('tspan')
            .attr('x', cx)
            .attr('dy', '-0.6em')
            .text(d.properties['name:en']);

        text.append('tspan')
            .attr('x', cx)
            .attr('dy', '1.2em')
            .text((+info.Population_2024).toLocaleString());
    });

});

// ----------------------------------------------------------
// Bouton mode total / normal
// ----------------------------------------------------------
document.getElementById("btnTotal2024").addEventListener("click", () => {

  pieMode = (pieMode === "normal") ? "total" : "normal";

  document.getElementById("btnTotal2024").textContent =
    pieMode === "normal" ? "Afficher Totaux" : "Afficher Urban/Rural";

  if (lastRegionInfo) {
    drawPie3D(lastRegionInfo);
  }
});

// ----------------------------------------------------------
// Reload on resize
// ----------------------------------------------------------
window.addEventListener("resize", () => location.reload());
