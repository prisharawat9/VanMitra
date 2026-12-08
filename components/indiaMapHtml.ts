export function buildIndiaLeafletHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Van Mitra - India GeoFence Map</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map { width: 100%; height: 100%; background: #040b07; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .leaflet-container { background: #07130c; }
    .animal-marker {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      font-size: 18px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.6);
      border: 3px solid #4ade80;
      background: rgba(11, 23, 16, 0.92);
      transition: transform 0.35s ease;
    }
    .animal-marker.outside {
      border-color: #ef4444;
      background: rgba(69, 10, 10, 0.95);
      animation: pulse 1.2s infinite;
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.7); }
      70% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
      100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
    }
    .vertex-badge {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #4ade80;
      color: #021a0b;
      font-weight: 800;
      font-size: 10px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #021a0b;
      box-shadow: 0 1px 4px rgba(0,0,0,0.6);
    }
    .region-pin {
      background: #0b1710;
      color: #4ade80;
      border: 2px solid #4ade80;
      border-radius: 12px;
      padding: 3px 7px;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgba(0,0,0,0.6);
    }
    .hud-banner {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 900;
      background: rgba(4, 11, 7, 0.88);
      border: 1px solid #244731;
      color: #e5e7eb;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      pointer-events: none;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <div id="hud" class="hud-banner">Click any region in India or tap map to outline a farm</div>
  <div id="map"></div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function () {
      function emit(payload) {
        var msg = JSON.stringify(payload);
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(msg);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(msg, "*");
        }
      }

      if (typeof L === "undefined") {
        document.getElementById("hud").textContent = "Map tiles offline — check internet connection";
        emit({ type: "mapError", message: "Leaflet failed to load" });
        return;
      }

      var map = L.map("map", { zoomControl: true }).setView([22.5937, 78.9629], 5);

      var streetLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap"
      });

      var satelliteLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19,
        attribution: "© Esri"
      });

      streetLayer.addTo(map);
      var currentLayer = "street";

      var regionLayer = L.layerGroup().addTo(map);
      var polygonLayer = L.layerGroup().addTo(map);
      var animalLayer = L.layerGroup().addTo(map);

      var currentMode = "outline";
      var lastViewKey = "";

      function applyState(state) {
        if (!state) return;
        currentMode = state.mode || "outline";

        var hud = document.getElementById("hud");
        if (currentMode === "select_region") {
          hud.textContent = "India Map: Tap any location or pin to select farm region";
        } else {
          hud.textContent = "Outline Mode: Tap map corners to draw farm fence (" + (state.polygon ? state.polygon.length : 0) + " pts)";
        }

        if (state.mapStyle && state.mapStyle !== currentLayer) {
          if (state.mapStyle === "satellite") {
            map.removeLayer(streetLayer);
            satelliteLayer.addTo(map);
          } else {
            map.removeLayer(satelliteLayer);
            streetLayer.addTo(map);
          }
          currentLayer = state.mapStyle;
        }

        if (state.view) {
          var vKey = state.view.key || (state.view.latitude + "," + state.view.longitude + "," + state.view.zoom);
          if (vKey !== lastViewKey) {
            lastViewKey = vKey;
            map.flyTo([state.view.latitude, state.view.longitude], state.view.zoom || 16, { duration: 0.9 });
          }
        }

        // Region pins across India
        regionLayer.clearLayers();
        if (Array.isArray(state.regions)) {
          state.regions.forEach(function (r) {
            if (r.id === "india") return;
            var icon = L.divIcon({
              className: "",
              html: '<div class="region-pin">📍 ' + r.name + '</div>',
              iconSize: [110, 24],
              iconAnchor: [55, 12]
            });
            var m = L.marker([r.latitude, r.longitude], { icon: icon }).addTo(regionLayer);
            m.on("click", function (ev) {
              L.DomEvent.stopPropagation(ev);
              emit({ type: "regionClicked", regionId: r.id, latitude: r.latitude, longitude: r.longitude });
            });
          });
        }

        // Outlined farm polygon & vertices
        polygonLayer.clearLayers();
        if (Array.isArray(state.polygon) && state.polygon.length > 0) {
          var latlngs = state.polygon.map(function (p) { return [p.latitude, p.longitude]; });
          if (latlngs.length >= 3) {
            L.polygon(latlngs, {
              color: "#4ade80",
              weight: 3,
              fillColor: "#4ade80",
              fillOpacity: 0.18
            }).addTo(polygonLayer);
          } else if (latlngs.length === 2) {
            L.polyline(latlngs, { color: "#4ade80", weight: 3, dashArray: "6 6" }).addTo(polygonLayer);
          }

          latlngs.forEach(function (pt, idx) {
            var vIcon = L.divIcon({
              className: "",
              html: '<div class="vertex-badge">P' + (idx + 1) + '</div>',
              iconSize: [20, 20],
              iconAnchor: [10, 10]
            });
            L.marker(pt, { icon: vIcon })
              .bindPopup("P" + (idx + 1) + ": " + pt[0].toFixed(5) + ", " + pt[1].toFixed(5))
              .addTo(polygonLayer);
          });
        }

        // Moving farm animals
        animalLayer.clearLayers();
        if (Array.isArray(state.animals)) {
          state.animals.forEach(function (a) {
            var cls = a.inside ? "animal-marker" : "animal-marker outside";
            var aIcon = L.divIcon({
              className: "",
              html: '<div class="' + cls + '">' + a.icon + '</div>',
              iconSize: [34, 34],
              iconAnchor: [17, 17]
            });
            var statusLabel = a.inside ? "INSIDE FARM" : "OUTSIDE FENCE";
            L.marker([a.latitude, a.longitude], { icon: aIcon })
              .bindPopup("<b>" + a.name + "</b><br/>Status: " + statusLabel + "<br/>" + a.latitude.toFixed(5) + ", " + a.longitude.toFixed(5))
              .addTo(animalLayer);
          });
        }
      }

      map.on("click", function (e) {
        emit({
          type: "mapClick",
          latitude: e.latlng.lat,
          longitude: e.latlng.lng,
          zoom: map.getZoom()
        });
      });

      function handleIncoming(raw) {
        try {
          var data = typeof raw === "string" ? JSON.parse(raw) : raw;
          if (data && data.type === "syncState") {
            applyState(data);
          }
        } catch (err) {}
      }

      window.addEventListener("message", function (ev) { handleIncoming(ev.data); });
      document.addEventListener("message", function (ev) { handleIncoming(ev.data); });

      emit({ type: "mapReady" });
    })();
  </script>
</body>
</html>`;
}
