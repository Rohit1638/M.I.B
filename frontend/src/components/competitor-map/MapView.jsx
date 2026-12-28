import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Map, LngLatBounds, NavigationControl } from 'maplibre-gl'
import { RotateCcw } from 'lucide-react'
import 'maplibre-gl/dist/maplibre-gl.css'
import BusinessLayer from './BusinessLayer'
import { located } from './businesses'

function simplify(map) {
  const layers = map.getStyle().layers
  for (const layer of layers) {
    if (layer.type === 'symbol' && ['poi', 'transportation_name', 'housenumber'].includes(layer['source-layer'])) {
      map.setLayoutProperty(layer.id, 'visibility', 'none')
    }
  }
  const building = layers.find(l => l['source-layer'] === 'building')
  if (!building) return
  map.addLayer({
    id: 'neighborhood', type: 'fill-extrusion', source: building.source, 'source-layer': 'building',
    minzoom: 13, paint: {
      'fill-extrusion-color': '#64748b', 'fill-extrusion-opacity': 0.38,
      'fill-extrusion-height': ['min', 20, ['to-number', ['get', 'render_height'], 8]],
    },
  }, layers.find(l => l.type === 'symbol')?.id)
}

function overview(map, buildings, tilted, duration) {
  if (!buildings.length) return
  const bounds = new LngLatBounds()
  for (const b of buildings) bounds.extend([b.lng, b.lat])
  const bearing = tilted ? -20 : 0
  const camera = map.cameraForBounds(bounds, { bearing, padding: 70, maxZoom: 15.6 })
  if (camera) map.easeTo({ ...camera, zoom: camera.zoom - (tilted ? 0.6 : 0), pitch: tilted ? 55 : 0, duration })
}

export default function MapView({ buildings, selected, onSelect }) {
  const container = useRef()
  const [map, setMap] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [tilted, setTilted] = useState(true)
  const mode = useRef(true)
  const reduced = useReducedMotion()
  const initial = useRef(buildings[0])

  useEffect(() => {
    let instance
    try {
      instance = new Map({
        container: container.current, style: 'https://tiles.openfreemap.org/styles/dark',
        center: [initial.current.lng, initial.current.lat], pitch: 55, bearing: -20, zoom: 15,
        attributionControl: { compact: false },
      })
    } catch {
      setFailed(true)
      return
    }
    const timeout = setTimeout(() => setFailed(true), 20000)
    instance.addControl(new NavigationControl({ visualizePitch: true }), 'bottom-left')
    instance.on('error', e => {
      if (!instance.getStyle()?.layers?.length || e.tile) setFailed(true)
    })
    instance.on('webglcontextlost', () => setFailed(true))
    instance.on('pitchend', () => {
      mode.current = instance.getPitch() > 0
      setTilted(mode.current)
    })
    instance.once('load', () => {
      clearTimeout(timeout)
      simplify(instance)
      setMap(instance)
    })
    const resize = new ResizeObserver(() => instance.resize())
    resize.observe(container.current)
    return () => {
      clearTimeout(timeout)
      resize.disconnect()
      instance.remove()
    }
  }, [attempt])

  useEffect(() => {
    if (map) overview(map, buildings, mode.current, 0)
  }, [map, buildings])

  useEffect(() => {
    if (!map || !located(selected)) return
    const desktop = window.matchMedia('(min-width: 768px)').matches
    const wide = container.current.clientWidth > 540
    map.flyTo({
      center: [selected.lng, selected.lat], zoom: 16.4,
      offset: desktop ? [wide ? -140 : -125, 60] : [0, -65], duration: reduced ? 0 : 800,
    })
  }, [map, selected, reduced])

  return <>
    <div ref={container} className="absolute inset-0" />
    {map && <BusinessLayer {...{ map, buildings, selected, onSelect, reduced }} />}
    {map && <div className="cm-actions">
      <button onClick={() => { onSelect(null); setTilted(true); overview(map, buildings, true, reduced ? 0 : 600) }}>
        <RotateCcw size={14} />Reset view
      </button>
      {[false, true].map(mode => <button key={String(mode)} aria-pressed={tilted === mode} onClick={() => {
        setTilted(mode)
        map.easeTo({ pitch: mode ? 55 : 0, bearing: mode ? -20 : 0, duration: reduced ? 0 : 450 })
      }}>{mode ? '3D' : '2D'}</button>)}
    </div>}
    {(!map || failed) && <div className="cm-message" role="status">
      {failed ? <>Map unavailable. Use the list or <button className="underline" onClick={() => {
        setMap(null); setFailed(false); setAttempt(n => n + 1)
      }}>retry</button>.</> : 'Loading map…'}
    </div>}
  </>
}
