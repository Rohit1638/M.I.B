import { useEffect, useRef } from 'react'
import { Marker, Popup } from 'maplibre-gl'
import { footprint } from './businesses'

const towers = 'business-towers'
const points = 'business-points'
const baseColor = ['get', 'color']
const color = ['case', ['boolean', ['feature-state', 'hover'], false], '#FFF5DF',
  ['boolean', ['feature-state', 'selected'], false], '#FFFFFF', baseColor]
const collection = features => ({ type: 'FeatureCollection', features })

export default function BusinessLayer({ map, buildings, selected, onSelect, reduced }) {
  const risen = useRef(false)
  useEffect(() => {
    for (const id of [points, towers]) {
      map.addSource(id, { type: 'geojson', data: collection([]) })
    }
    map.addLayer({ id: points, source: points, type: 'circle', paint: {
      'circle-color': color, 'circle-radius': 6, 'circle-stroke-width': 2,
      'circle-stroke-color': '#101827', 'circle-pitch-alignment': 'map',
    } })
    map.addLayer({ id: towers, source: towers, type: 'fill-extrusion', paint: {
      'fill-extrusion-color': color, 'fill-extrusion-height': 0,
      'fill-extrusion-vertical-gradient': true,
    } })
    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 12, className: 'business-tip' })
    const hit = e => map.queryRenderedFeatures(e.point, { layers: [points, towers] })[0]
    let hovered
    function move(e) {
      const feature = e && hit(e)
      if (hovered !== feature?.id) {
        for (const source of [points, towers]) {
          if (hovered != null) map.setFeatureState({ source, id: hovered }, { hover: false })
          if (feature) map.setFeatureState({ source, id: feature.id }, { hover: true })
        }
        hovered = feature?.id
        map.getCanvas().style.cursor = feature ? 'pointer' : ''
        if (feature) popup.setText(feature.properties.name).setLngLat(e.lngLat).addTo(map)
        else popup.remove()
      }
      if (feature) popup.setLngLat(e.lngLat)
    }
    const leave = () => move(null)
    const click = e => onSelect(hit(e)?.properties.key ?? null)
    const subscriptions = [
      map.on('mousemove', move), map.on('mouseout', leave),
      map.on('movestart', leave), map.on('click', click),
    ]
    return () => {
      popup.remove()
      subscriptions.forEach(subscription => subscription.unsubscribe())
      if (!map.style) return
      for (const id of [towers, points]) {
        if (map.getLayer(id)) map.removeLayer(id)
        if (map.getSource(id)) map.removeSource(id)
      }
    }
  }, [map, onSelect])

  useEffect(() => {
    for (const source of [points, towers]) {
      map.removeFeatureState({ source })
      map.getSource(source).setData(collection(buildings.map((b, id) => ({
        type: 'Feature', id,
        properties: { key: b.id, name: b.name, height: b.height, color: b.color },
        geometry: source === towers ? { type: 'Polygon', coordinates: [footprint(b)] }
          : { type: 'Point', coordinates: [b.lng, b.lat] },
      }))))
    }
    const owner = buildings.find(b => b.isMine)
    if (!owner) return
    const element = document.createElement('div')
    element.className = 'business-owner'
    const label = document.createElement('span')
    label.textContent = 'You'
    element.append(label)
    const marker = new Marker({ element }).setLngLat([owner.lng, owner.lat]).addTo(map)
    return () => marker.remove()
  }, [map, buildings])

  useEffect(() => {
    const id = buildings.findIndex(b => b.id === selected?.id)
    if (id < 0) return
    for (const source of [points, towers]) map.setFeatureState({ source, id }, { selected: true })
    return () => {
      if (!map.style) return
      for (const source of [points, towers]) {
        if (map.getSource(source)) map.setFeatureState({ source, id }, { selected: false })
      }
    }
  }, [map, selected, buildings])

  useEffect(() => {
    let frame
    const start = performance.now()
    function rise(now) {
      if (!map.style) return
      const progress = reduced || risen.current ? 1 : Math.min(1, (now - start) / 950)
      map.setPaintProperty(towers, 'fill-extrusion-height', ['*', ['get', 'height'], 1 - (1 - progress) ** 3])
      if (progress < 1) frame = requestAnimationFrame(rise)
      else risen.current = true
    }
    rise(start)
    return () => cancelAnimationFrame(frame)
  }, [map, reduced])
  return null
}
