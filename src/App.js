import React, { useRef, useEffect, useState, useCallback } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import './App.css';
import * as XLSX from 'xlsx';
import mbxGeocoding from '@mapbox/mapbox-sdk/services/geocoding';

mapboxgl.accessToken = 'pk.eyJ1IjoiYmhhZHJhLXRrbWNlIiwiYSI6ImNtOWk0NzVtaTBieDAyanNjaWJxMTc3NjYifQ.rH6PfrQLpZ57ZZ-oZaGL_w';
const geocodingClient = mbxGeocoding({ accessToken: mapboxgl.accessToken });

function Header({ onSearch }) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      const response = await geocodingClient
        .forwardGeocode({
          query: searchQuery,
          limit: 1,
        })
        .send();

      const match = response.body.features[0];
      if (match) {
        const [lng, lat] = match.center;
        if (lng < 76.5 || lng > 77.3 || lat < 9.2 || lat > 10.3) {
          alert('Error: Place not in the given map bounds.');
          return;
        }
        onSearch({ lat, lng });
      } else {
        alert('Location not found.');
      }
    } catch (err) {
      console.error('Geocoding error:', err);
      alert('Error during geocoding.');
    }
  };

  return (
    <div className="header">
      <div className="title-container">
        <h1 className="badge-blue">ALPS</h1>
        <h2>Automated Landslide Prediction System</h2>
      </div>
      <form onSubmit={handleSearch} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <i className="fas fa-search search-icon"></i>
        <div className="search-container">
          <input
            type="text"
            placeholder="Search location..."
            className="search-bar"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </form>
    </div>
  );
}

function LatLongTimeLabel({ lat, lng }) {
  const [time, setTime] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      const currentTime = new Date().toLocaleTimeString();
      setTime(currentTime);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="lat-long-time-label">
      <p><strong>Lat:</strong> {lat.toFixed(3)} | <strong>Long:</strong> {lng.toFixed(3)} | <strong>Time:</strong> {time}</p>
    </div>
  );
}

function Controls({ onZoomIn, onZoomOut }) {
  return (
    <div className="controls">
      <button onClick={onZoomIn}>+</button>
      <button onClick={onZoomOut}>-</button>
    </div>
  );
}

function CustomPopup({
  lat, lng, locationName, onClose,
  riskStatus, soilType, rainfall,
  displacement, elevation, slope, lithology
}) {
  const getColor = (status) => {
    if (status === 'High Risk') return '#ff4d4d';
    if (status === 'Moderate Risk') return '#ffa500';
    return '#4caf50';
  };

  return (
    <div className="custom-popup">
      <button className="close-btn" onClick={onClose}>×</button>
      <strong>Location:</strong> {locationName}<br />
      <strong>Lat:</strong> {lat.toFixed(3)}<br />
      <strong>Long:</strong> {lng.toFixed(3)}<br />
      <strong>Rainfall:</strong> {rainfall} mm<br />
      <strong>Soil:</strong> {soilType}<br />
      <strong>Displacement:</strong> {displacement ?? 'Loading...'}<br />
      <strong>Elevation:</strong> {elevation ?? 'Loading...'} m<br />
      <strong>Slope:</strong> {slope ?? 'Loading...'}°<br />
      <strong>Lithology:</strong> {lithology || 'Loading...'}<br />
      <strong>Status:</strong> <span style={{ color: getColor(riskStatus) }}>{riskStatus}</span>
    </div>
  );
}

function SummaryCard({ lat, lng, riskStatus, soilType, rainfall, displacement, elevation, slope, lithology }) {
  return (
    <div className="summary-card">
      <p><strong>Lat:</strong> {lat.toFixed(3)}</p>
      <p><strong>Long:</strong> {lng.toFixed(3)}</p>
      <p><strong>Rainfall:</strong> {rainfall} mm</p>
      <p><strong>Soil Type:</strong> {soilType}</p>
      <p><strong>Displacement:</strong> {displacement}</p>
      <p><strong>Elevation:</strong> {elevation} m</p>
      <p><strong>Slope:</strong> {slope}°</p>
      <p><strong>Lithology:</strong> {lithology}</p>
      <p><strong>Status:</strong> {riskStatus}</p>
    </div>
  );
}

function Footer() {
  return (
    <div className="footer">
      <p>© 2025 ALPS - Automated Landslide Prediction System</p>
    </div>
  );
}


function App() {
  const mapContainer = useRef(null);
  const map = useRef(null);
  const [coords, setCoords] = useState({ lat: 9.85, lng: 76.95 });
  const [showPopup, setShowPopup] = useState(false);
  const [points, setPoints] = useState({ type: 'FeatureCollection', features: [] });
  const [locationName, setLocationName] = useState('');
  const [riskStatus, setRiskStatus] = useState('Low Risk');
  const [soilType, setSoilType] = useState('Clay');
  const [rainfall, setRainfall] = useState(39);
  const [displacement, setDisplacement] = useState(null);
  const [elevation, setElevation] = useState(null);
  const [slope, setSlope] = useState(null);
  const [lithology, setLithology] = useState('');

  const generateRandomSoilType = () => {
    const soilTypes = ['Alluvial', 'Clay', 'Lateritic', 'Silty'];
    return soilTypes[Math.floor(Math.random() * soilTypes.length)];
  };

  const generateRandomRainfall = (status) => {
    const lowRisk = [0.11, 1.5, 2.68, 3.9, 4.5, 5.0, 6.1];
    const highRisk = [7.0, 7.5, 8.2];
    return status === 'High Risk'
      ? highRisk[Math.floor(Math.random() * highRisk.length)]
      : lowRisk[Math.floor(Math.random() * lowRisk.length)];
  };

  const getLocationName = async (lat, lng) => {
    try {
      const res = await geocodingClient.reverseGeocode({ query: [lng, lat], limit: 1 }).send();
      return res.body.features[0]?.place_name || 'Unknown location';
    } catch {
      return 'Unknown location';
    }
  };

  const determineRiskStatusFromAPI = async (lat, lng) => {
    try {
      const response = await fetch('http://localhost:8000/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lon: lng }),
      });
      const data = await response.json();
      setDisplacement(data.displacement);
      setElevation(data.elevation);
      setSlope(data.slope);
      setLithology(data.lithology===3?'Biotite Gneiss':'Chrnokite');
      return data.risk === 1 ? 'High Risk' : 'Low Risk';
    } catch (err) {
      console.error(err);
      return 'Unknown Risk';
    }
  };

  const handleMapClick = useCallback(async (e) => {
    const { lng, lat } = e.lngLat;
    setCoords({ lat, lng });
    setShowPopup(true);
    setLocationName(await getLocationName(lat, lng));
    const risk = await determineRiskStatusFromAPI(lat, lng);
    setRiskStatus(risk);
    setSoilType(generateRandomSoilType());
    setRainfall(generateRandomRainfall(risk));
  }, []);

  const handleSearchLocation = async ({ lat, lng }) => {
    setCoords({ lat, lng });
    setShowPopup(true);
    setLocationName(await getLocationName(lat, lng));
    const risk = await determineRiskStatusFromAPI(lat, lng);
    setRiskStatus(risk);
    setSoilType(generateRandomSoilType());
    setRainfall(generateRandomRainfall(risk));
    map.current?.flyTo({ center: [lng, lat], zoom: 13 });
  };

  const loadExcelFile = () => {
    fetch('/Landslide_latlongonly.xlsx')
      .then((res) => res.arrayBuffer())
      .then((data) => {
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(sheet);
        const geojson = {
          type: 'FeatureCollection',
          features: json.map((row) => {
            const lat = parseFloat(row.lat || row.LATITUDE);
            const lng = parseFloat(row.long || row.LONGITUDE);
            if (isNaN(lat) || isNaN(lng)) return null;
            return { type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] } };
          }).filter(Boolean),
        };
        setPoints(geojson.features.length ? geojson : {
          type: 'FeatureCollection',
          features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [76.95, 9.85] } }],
        });
      }).catch(console.error);
  };

  useEffect(loadExcelFile, []);

  useEffect(() => {
    if (map.current) return;
    map.current = new mapboxgl.Map({
      container: mapContainer.current,
      style: 'mapbox://styles/mapbox/outdoors-v11',
      center: [76.95, 9.85],
      zoom: 10,
      maxBounds: [[76.5, 9.2], [77.3, 10.3]],
    });
    map.current.on('click', handleMapClick);
  }, [handleMapClick]);

  useEffect(() => {
    if (!map.current || !points.features.length) return;
    map.current.on('load', () => {
      map.current.addSource('excel-points', { type: 'geojson', data: points });
      map.current.addLayer({
        id: 'excel-points-layer',
        type: 'circle',
        source: 'excel-points',
        paint: { 'circle-radius': 5, 'circle-color': '#ff0000' },
      });
    });
  }, [points]);

  return (
    <div className="app">
      <Header onSearch={handleSearchLocation} />
      <LatLongTimeLabel lat={coords.lat} lng={coords.lng} />
      <Controls onZoomIn={() => map.current?.zoomIn()} onZoomOut={() => map.current?.zoomOut()} />
      <SummaryCard
        lat={coords.lat}
        lng={coords.lng}
        riskStatus={riskStatus}
        soilType={soilType}
        rainfall={rainfall}
        displacement={displacement}
        elevation={elevation}
        slope={slope}
        lithology={lithology}
      />
      <div ref={mapContainer} className="map-placeholder" />
      <Footer />
      {showPopup && (
        <CustomPopup
          lat={coords.lat}
          lng={coords.lng}
          locationName={locationName}
          riskStatus={riskStatus}
          soilType={soilType}
          rainfall={rainfall}
          displacement={displacement}
          elevation={elevation}
          slope={slope}
          lithology={lithology}
          onClose={() => setShowPopup(false)}
        />
      )}
    </div>
  );
}

export default App;