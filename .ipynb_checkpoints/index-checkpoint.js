const width = 800;
const height = 800;

const svg = d3.select("svg")
  .attr("width", width)
  .attr("height", height);

let socioData = {};

// 1️⃣ Charger les données socio-économiques
d3.csv("datasocio.csv").then(data => {
  data.forEach(d => {
    const key = d.region.replace(/\s*\(.*?\)\s*/g, "").trim();
    socioData[key] = d;
  });
  console.log("✅ Données socio-économiques chargées :", socioData);

  // 2️⃣ Charger la carte du Maroc
  d3.json("https://cdn.jsdelivr.net/npm/morocco-map/data/regions.json")
    .then(jsonData => {
      const regions = topojson.feature(jsonData, jsonData.objects.regions);
      const projection = d3.geoMercator().fitSize([width, height], regions);
      const pathGenerator = d3.geoPath().projection(projection);

      svg.selectAll('path')
        .data(regions.features.filter(d => d.properties)) // filtrer les régions sans propriétés
        .enter()
        .append('path')
        .attr('class', 'region')
        .attr('d', pathGenerator)
        .attr('fill', 'brown')
        .attr('opacity', 0.85)
        .on('mouseover', function() { d3.select(this).attr('opacity', 0.5); })
        .on('mouseout', function() { d3.select(this).attr('opacity', 0.85); })
        .on('click', function(event, d) {
          // Choisir un nom disponible
          let regionName = d.properties["name:en"] || d.properties["name:fr"] || d.properties["name:ar"] || "Région inconnue";
          // Nettoyer le nom pour matcher le CSV
          regionName = regionName.replace(/\s*\(EH-partial\)\s*/g, "").trim();

          const info = socioData[regionName];

          d3.select("#info-box").style("display", "block");
          d3.select("#region-name").text(regionName);

          if (info) {
            d3.select("#population").text(`Population : ${(+info.population2017).toLocaleString("fr-FR")}`);
            d3.select("#chomage").text(`Taux de chômage : ${info.chomage2017 || "N/A"} %`);
            d3.select("#activite").text(`Taux d’activité : ${info.activite2017 || "N/A"} %`);
            d3.select("#urbanisation").text(`Taux d’urbanisation : ${info.urbanisation2017 || "N/A"} %`);
          } else {
            d3.selectAll("#info-box p").text("Aucune donnée disponible");
          }
        });
    })
    .catch(err => console.error("Erreur lors du chargement de la carte :", err));
});
