import { useEffect,useRef,useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { CafeCard,PublicTable } from "@bg/contracts";
import { Button } from "../../ui/primitives";

const areaPoints=new Map<string,L.LatLngTuple>([["ونک",[35.76,51.41]],["پونک",[35.76,51.33]],["صادقیه",[35.72,51.34]]]);
const tehran:L.LatLngTuple=[35.73,51.39];

export default function ExploreMap({cafes,tables,onSelect,onList}:{cafes:CafeCard[];tables:PublicTable[];onSelect:(key:string)=>void;onList:()=>void}){
  const container=useRef<HTMLDivElement>(null);
  const [failed,setFailed]=useState(false);
  const selection=useRef(onSelect);
  selection.current=onSelect;
  useEffect(()=>{
    if(!container.current)return;
    const map=L.map(container.current,{scrollWheelZoom:false}).setView(tehran,11);
    const tiles=L.tileLayer(import.meta.env.VITE_MAP_TILE_URL||"https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
      maxZoom:19,
      attribution:import.meta.env.VITE_MAP_ATTRIBUTION||'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    }).addTo(map);
    tiles.on("tileerror",()=>setFailed(true));
    const clusters=new Map<string,{point:L.LatLngTuple;key:string;label:string;count:number}>();
    for(const table of tables){
      const cafe=cafes.find(item=>item.id===table.cafeId);
      const point=cafe?.latitude!=null&&cafe.longitude!=null?[cafe.latitude,cafe.longitude] as L.LatLngTuple:areaPoints.get(table.area??"");
      if(!point)continue;
      const key=cafe?"venue:"+cafe.id:"area:"+table.area;
      const group=clusters.get(key);
      if(group)group.count++;
      else clusters.set(key,{point,key,label:cafe?.name??table.area??"",count:1});
    }
    const markers:L.LatLngTuple[]=[];
    function pin(point:L.LatLngTuple,key:string,title:string,icon:string){
      markers.push(point);
      const marker=L.marker(point,{title,alt:title,icon:L.divIcon({className:"explore-pin",html:icon,iconSize:[32,32],iconAnchor:[16,16]})}).addTo(map);
      marker.on("click",()=>selection.current(key));
    }
    for(const cafe of cafes){
      if(cafe.latitude===null||cafe.longitude===null)continue;
      const group=clusters.get("venue:"+cafe.id);
      pin([cafe.latitude,cafe.longitude],"cafe:"+cafe.id,cafe.name,group?String(group.count):"☕");
    }
    for(const group of clusters.values()){
      if(group.key.startsWith("area:"))pin(group.point,group.key,group.label+" (تقریبی)",String(group.count));
      else if(!cafes.some(cafe=>"venue:"+cafe.id===group.key&&cafe.latitude!==null&&cafe.longitude!==null)) pin(group.point,group.key,group.label+" (تقریبی)",String(group.count));
    }
    if(markers.length)map.fitBounds(markers,{padding:[35,35],maxZoom:14});
    return ()=>{map.remove();};
  },[cafes,tables]);
  return <>
    {failed&&<div className="map-fallback" role="status">بخشی از نقشه بارگذاری نشد. <Button variant="outline" onClick={onList}>برگشت به فهرست</Button></div>}
    <div ref={container} className="explore-map" dir="ltr" aria-label="نقشه کافه‌ها و میزهای تهران"/>
    <p className="detail-muted">عدد روی نشانگر تعداد میزهاست. مکان محله‌ها تقریبیه.</p>
  </>;
}
