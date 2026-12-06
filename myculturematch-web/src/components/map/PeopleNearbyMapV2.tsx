import React,{useEffect,useMemo,useRef,useState}from'react';
import * as maplibregl from'maplibre-gl';
import type{Map as MapLibreMap,Marker}from'maplibre-gl';
import Supercluster from'supercluster';
import{AnimatePresence,motion}from'framer-motion';
import{Bookmark,ChevronLeft,Crosshair,EyeOff,Globe2,Heart,LocateFixed,MoreHorizontal,Navigation,RefreshCw,Search,Settings,ShieldCheck,SlidersHorizontal,StickyNote,Trash2,X}from'lucide-react';
import{api}from'@/src/services/api';
import{mapNotesService,type MapNote}from'@/src/services/mapNotesService';
import{apiErrorMessage}from'@/src/lib/apiErrors';
import{useActionState}from'@/src/hooks/useActionState';
import{useUIStore}from'@/src/stores/useUIStore';
import{useAppStore}from'@/src/stores/useAppStore';
import{Dialog}from'@/src/components/ui/Dialog';
import{LocationAudienceSection}from'./LocationAudienceSection';
import{MapStateNotice}from'./MapStateNotice';
import{PlaceProposalDialog}from'./PlaceProposalDialog';
import{PlaceReportButton}from'./PlaceReportButton';
import{EventCreateDialog}from'./EventCreateDialog';
import{formatEventDate}from'@/src/lib/eventForm';
import{placeCategory}from'@/src/lib/placeCategories';
import{classifyGeoError,computeMapStatus,type GeoProblem}from'@/src/lib/mapState';
import{getMapStyle}from'@/src/lib/mapStyle';
import{buildClusterMarker,buildEventMarker,buildPersonMarker,buildPlaceMarker,buildStoryMarker,clearMarkers,initials,syncMarkers,type WantedMarker}from'./mapMarkers';
import{coarsePositionQuery}from'@/src/lib/geoPrivacy';
import{createLatestGuard}from'@/src/lib/latestGuard';
import maplibreWorkerUrl from'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import'maplibre-gl/dist/maplibre-gl.css';

// MapLibre 6 cherche son worker à côté du bundle pré-optimisé par Vite (404 en dev).
// On lui fournit explicitement l'URL du worker fourni par le paquet.
maplibregl.setWorkerUrl(maplibreWorkerUrl);

type Person={id:string;name:string;username:string;avatar:string|null;bio:string|null;country:string|null;latitude:number;longitude:number;distanceLabel:string|null;matchScore?:number;isMutualFollow:boolean;isFriendOfFriend?:boolean;isActive:boolean};
type StoryMarker={id:string;userId:string;name:string;avatar:string|null;img:string;type:'image'|'video';caption:string|null;latitude:number;longitude:number;placeLabel:string|null;viewed:boolean};
type MapEvent={id:string;title:string;description:string|null;startsAt:string;endsAt:string|null;visibility:string;status:string;latitude:number;longitude:number;locationLabel:string|null;organizer:{id:string;name:string;avatar:string|null};going:number;interested:number;myRsvp:'going'|'interested'|null;isOrganizer:boolean};
type MapPlace={id:string;name:string;category:string;description:string|null;country:string|null;latitude:number;longitude:number};
type Sheet=null|{kind:'person';person:Person}|{kind:'place';place:MapPlace}|{kind:'event';event:MapEvent}|{kind:'story';story:StoryMarker}|{kind:'settings'}|{kind:'note';note:MapNote};
type Reach={count:number;scope:string;openToStrangers:boolean};
type Settings={sharingEnabled:boolean;visibility:'nobody'|'friends'|'friends_of_friends'|'nearby'|'everyone';precision:'approximate'|'area';ghostMode:boolean;audienceMode?:'default'|'selected'|'except';showDistance:boolean;showActiveStatus:boolean;nearbyNotify?:boolean;expiresAt:string|null};
const TopIconButton: React.FC<{ label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ label, onClick, disabled, children }) => (
  <div className="pointer-events-auto group relative">
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className="grid h-11 w-11 place-items-center rounded-full bg-white/95 text-app-black shadow-lg transition-colors hover:bg-white dark:bg-zinc-950/95 dark:text-white dark:hover:bg-zinc-900 disabled:opacity-50">{children}</button>
    <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-zinc-950 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 dark:bg-white dark:text-black">{label}</span>
  </div>
);

const locate=()=>new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000,maximumAge:15000}));

export const PeopleNearbyMapV2:React.FC=()=>{
 const{busy,errors,run,setError}=useActionState();
 const el=useRef<HTMLDivElement>(null),noteMarkers=useRef(new Map<string,Marker>()),searchInputRef=useRef<HTMLInputElement>(null),map=useRef<MapLibreMap|null>(null),markers=useRef(new Map<string,Marker>()),index=useRef<Supercluster<Person>|null>(null),indexGen=useRef(0);
 const[people,setPeople]=useState<Person[]>([]),[settings,setSettings]=useState<Settings|null>(null),[sheet,setSheet]=useState<Sheet>(null),[loading,setLoading]=useState(true),[locating,setLocating]=useState(false),[query,setQuery]=useState(''),[filter,setFilter]=useState<'all'|'friends'|'fof'>('all'),[searching,setSearching]=useState(false);
 /* Une seule fiche à la fois (personne, lieu, événement, story ou réglages) : jamais de fiches superposées. */
 const selected=sheet?.kind==='person'?sheet.person:null,placeSel=sheet?.kind==='place'?sheet.place:null,eventSel=sheet?.kind==='event'?sheet.event:null,viewing=sheet?.kind==='story'?sheet.story:null,noteSel=sheet?.kind==='note'?sheet.note:null,open=sheet?.kind==='settings';
 const closeSheet=()=>setSheet(null),setSelected=(p:Person|null)=>setSheet(p?{kind:'person',person:p}:null),setPlaceSel=(pl:MapPlace|null)=>setSheet(pl?{kind:'place',place:pl}:null),setEventSel=(ev:MapEvent|null)=>setSheet(ev?{kind:'event',event:ev}:null),setViewing=(st:StoryMarker|null)=>setSheet(st?{kind:'story',story:st}:null),setOpen=(o:boolean)=>setSheet(o?{kind:'settings'}:null);
 const visible=useMemo(()=>people.filter(p=>filter==='all'||(filter==='friends'&&p.isMutualFollow)||(filter==='fof'&&p.isFriendOfFriend)),[people,filter]);
 const[reach,setReach]=useState<Reach|null>(null),[failed,setFailed]=useState(false),[stories,setStories]=useState<StoryMarker[]>([]),storyMarkers=useRef(new Map<string,Marker>()),[places,setPlaces]=useState<MapPlace[]>([]),[showPlaces,setShowPlaces]=useState(true),[proposing,setProposing]=useState(false),placeMarkers=useRef(new Map<string,Marker>()),[events,setEvents]=useState<MapEvent[]>([]),[showEvents,setShowEvents]=useState(true),[creatingEvent,setCreatingEvent]=useState(false),eventMarkers=useRef(new Map<string,Marker>()),[geoProblem,setGeoProblem]=useState<GeoProblem|null>(null),[enableError,setEnableError]=useState<string|null>(null),indexFor=useRef<Person[]|null>(null),placesGuard=useRef(createLatestGuard()).current,eventsGuard=useRef(createLatestGuard()).current,[savedPlaces,setSavedPlaces]=useState<Set<string>>(new Set()),[showSaved,setShowSaved]=useState(false),[showActions,setShowActions]=useState(false),[sheetOpen,setSheetOpen]=useState(true),[notes,setNotes]=useState<MapNote[]>([]),[noteOpen,setNoteOpen]=useState(false),[noteText,setNoteText]=useState(''),[noteBusy,setNoteBusy]=useState(false);
 const setActiveTab=useUIStore(st=>st.setActiveTab),setSelectedProfileUserId=useAppStore(st=>st.setSelectedProfileUserId),currentUser=useAppStore(st=>st.currentUser);
 const openProfile=(id:string)=>{setSelectedProfileUserId(id);setActiveTab('Profil');setSelected(null)};
 const refresh=async(pos?:GeolocationPosition)=>{setLoading(true);try{const q=coarsePositionQuery(pos?.coords);const[r,s,rc,st]=await Promise.all([api.get<{people:Person[]}>('/api/location/nearby'+q),api.get<{settings:Settings}>('/api/location/settings'),api.get<Reach>('/api/location/reach').catch(()=>null),api.get<{stories:StoryMarker[]}>('/api/location/stories'+q).catch(()=>({stories:[] as StoryMarker[]}))]);setPeople(r.people??[]);setStories(st.stories??[]);setSettings(s.settings);setReach(rc);setFailed(false)}catch{setFailed(true)}finally{setLoading(false)}};
 useEffect(()=>{refresh()},[]);
  // Heartbeat #143: front n'appelait jamais POST /api/location/heartbeat
  useEffect(()=>{
    if(!settings?.sharingEnabled || settings?.ghostMode) return;
    const beat=()=>api.post('/api/location/heartbeat',{}).catch(()=>undefined);
    beat();
    const id=setInterval(beat,5*60*1000);
    const onVis=()=>{ if(document.visibilityState==='visible') beat(); };
    document.addEventListener('visibilitychange',onVis);
    return()=>{ clearInterval(id); document.removeEventListener('visibilitychange',onVis); };
  },[settings?.sharingEnabled, settings?.ghostMode]);
 useEffect(()=>{const load=()=>{const c=map.current?.getCenter();mapNotesService.list(c?.lat,c?.lng).then((r)=>setNotes(r.notes??[])).catch(()=>setNotes([]))};load();const m=map.current;if(!m)return;m.on('moveend',load);return()=>{m.off('moveend',load)}},[]);
 const publishNote=async()=>{const text=noteText.trim();if(!text||noteBusy)return;setNoteBusy(true);try{const c=map.current?.getCenter();const created=await mapNotesService.create({text,latitude:c?.lat??0,longitude:c?.lng??0});setNotes((cur)=>[...cur,created]);setNoteText('');setNoteOpen(false)}catch{setError('notes','La note n’a pas pu être publiée.')}finally{setNoteBusy(false)}};
 const removeNote=async(note:MapNote)=>{setNotes((cur)=>cur.filter((n)=>n.id!==note.id));setSheet(null);try{await mapNotesService.remove(note.id)}catch{setNotes((cur)=>[...cur,note])}};
 useEffect(()=>{if(!el.current)return;const m=new maplibregl.Map({container:el.current,style:getMapStyle(),center:[2.35,6.37],zoom:3,attributionControl:false,cooperativeGestures:false});m.addControl(new maplibregl.NavigationControl({showCompass:false}),'bottom-right');m.addControl(new maplibregl.AttributionControl({compact:true}),'bottom-left');map.current=m;return()=>m.remove()},[]);
 const draw=()=>{const m=map.current;if(!m)return;if(!visible.length){clearMarkers(markers.current);return}if(indexFor.current!==visible||!index.current){const built=new Supercluster<Person>({radius:64,maxZoom:17});built.load(visible.map(p=>({type:'Feature',geometry:{type:'Point',coordinates:[p.longitude,p.latitude]},properties:{person:p}} as any)));index.current=built;indexFor.current=visible;indexGen.current+=1}const idx=index.current,gen=indexGen.current;const b=m.getBounds(),z=Math.round(m.getZoom());const wanted:WantedMarker[]=[];for(const c of idx.getClusters([b.getWest(),b.getSouth(),b.getEast(),b.getNorth()],z) as any[]){const[lon,lat]=c.geometry.coordinates as[number,number];if(c.properties.cluster){const n=c.properties.point_count as number,cid=c.properties.cluster_id as number;wanted.push({key:`c:${gen}:${cid}:${n}`,lngLat:[lon,lat],build:()=>buildClusterMarker(n),onClick:()=>m.easeTo({center:[lon,lat],zoom:idx.getClusterExpansionZoom(cid),duration:500})})}else{const p=c.properties.person as Person;wanted.push({key:`p:${p.id}:${p.isActive}:${p.name}:${p.avatar??''}`,lngLat:[lon,lat],build:()=>buildPersonMarker(p),onClick:()=>setSelected(p)})}}syncMarkers(m,markers.current,wanted)};
 useEffect(()=>{draw();const m=map.current;if(!m)return;const h=()=>draw();m.on('moveend',h);return()=>{m.off('moveend',h)}},[visible]);
 useEffect(() => {
   const m = map.current;
   if (!m) return;
   syncMarkers(m, storyMarkers.current, stories.map((st) => ({
     key: `s:${st.id}:${st.viewed}`,
     lngLat: [st.longitude, st.latitude] as [number, number],
     build: () => buildStoryMarker(st),
     onClick: () => {
       setViewing(st);
       // Marquage « vue » facultatif : la story reste lisible si l'API échoue.
       api.post(`/api/stories/${st.id}/view`).catch(() => undefined);
       setStories((cur) => cur.map((x) => x.id === st.id ? { ...x, viewed: true } : x));
     },
   })));
 }, [stories]);
 useEffect(() => {
   const m = map.current;
   if (!m) return;
   syncMarkers(m, noteMarkers.current, notes.map((n) => ({
     key: `n:${n.id}`,
     lngLat: [n.longitude, n.latitude] as [number, number],
     build: () => {
       const b = document.createElement('button');
       b.type = 'button';
       b.setAttribute('aria-label', `Note de ${n.author.name} : ${n.text}`);
       b.className = 'max-w-[130px] rounded-2xl border-2 border-white bg-amber-100 px-2 py-1.5 text-left text-[10px] font-bold leading-tight text-amber-950 shadow-xl hover:brightness-95 dark:border-zinc-900';
       b.textContent = n.text.length > 40 ? `${n.text.slice(0, 40)}…` : n.text;
       return b;
     },
     onClick: () => setSheet({ kind: 'note', note: n }),
   })));
 }, [notes]);
 useEffect(()=>{const m=map.current;if(!m||!showPlaces){setPlaces([]);return}let timer:ReturnType<typeof setTimeout>|undefined;const load=()=>{const isLatest=placesGuard.begin();const c=m.getCenter();api.get<{places:MapPlace[]}>(`/api/places?lat=${c.lat}&lon=${c.lng}&radiusKm=25`).then(r=>{if(isLatest()){setPlaces(r.places??[]);setError('places',null)}}).catch(e=>{if(isLatest())setError('places',apiErrorMessage(e,'Impossible de charger les lieux de cette zone.'))})};const onMove=()=>{clearTimeout(timer);timer=setTimeout(load,600)};load();m.on('moveend',onMove);return()=>{placesGuard.cancel();clearTimeout(timer);m.off('moveend',onMove)}},[showPlaces]);
 useEffect(()=>{const m=map.current;if(!m)return;syncMarkers(m,placeMarkers.current,showPlaces?places.map(pl=>{const cat=placeCategory(pl.category);return{key:`l:${pl.id}`,lngLat:[pl.longitude,pl.latitude] as [number,number],build:()=>buildPlaceMarker(`${cat.label} : ${pl.name}`,cat.icon),onClick:()=>setPlaceSel(pl)}}):[])},[places,showPlaces]);
 const loadEvents=()=>{const m=map.current;if(!m)return;const isLatest=eventsGuard.begin();const c=m.getCenter();api.get<{events:MapEvent[]}>(`/api/events?lat=${c.lat}&lon=${c.lng}&radiusKm=25`).then(r=>{if(isLatest()){setEvents(r.events??[]);setError('events',null)}}).catch(e=>{if(isLatest())setError('events',apiErrorMessage(e,'Impossible de charger les événements de cette zone.'))})};
 useEffect(()=>{const m=map.current;if(!m||!showEvents){setEvents([]);return}let timer:ReturnType<typeof setTimeout>|undefined;const onMove=()=>{clearTimeout(timer);timer=setTimeout(loadEvents,600)};loadEvents();m.on('moveend',onMove);return()=>{eventsGuard.cancel();clearTimeout(timer);m.off('moveend',onMove)}},[showEvents]);
 useEffect(()=>{const m=map.current;if(!m)return;syncMarkers(m,eventMarkers.current,showEvents?events.map(ev=>({key:`e:${ev.id}:${ev.status}`,lngLat:[ev.longitude,ev.latitude] as [number,number],build:()=>buildEventMarker(`Événement : ${ev.title}, ${formatEventDate(ev.startsAt)}`),onClick:()=>setEventSel(ev)})):[])},[events,showEvents]);
 useEffect(()=>()=>{clearMarkers(markers.current);clearMarkers(storyMarkers.current);clearMarkers(placeMarkers.current);clearMarkers(eventMarkers.current);clearMarkers(noteMarkers.current)},[]);
 useEffect(()=>{setError('rsvp',null);setError('cancel',null)},[eventSel?.id,setError]);
 const rsvp=(ev:MapEvent,status:'going'|'interested'|null)=>run('rsvp',async()=>{const next=await api.post<MapEvent>(`/api/events/${ev.id}/rsvp`,{status});setSheet(cur=>cur?.kind==='event'&&cur.event.id===next.id?{kind:'event',event:next}:cur);setEvents(cur=>cur.map(x=>x.id===next.id?next:x))},'Ta réponse n’a pas été enregistrée. Réessaie.');
 const cancelEvent=(ev:MapEvent)=>run('cancel',async()=>{await api.delete(`/api/events/${ev.id}`);setSheet(cur=>cur?.kind==='event'&&cur.event.id===ev.id?null:cur);loadEvents()},'L’événement n’a pas pu être annulé. Réessaie.');
 const searchPlace=async()=>{const term=query.trim();if(!term||searching)return;setSearching(true);try{const person=people.find(p=>`${p.name} ${p.username} ${p.country??''}`.toLowerCase().includes(term.toLowerCase()));if(person){setSelected(person);map.current?.easeTo({center:[person.longitude,person.latitude],zoom:13,duration:700});return;}const{results}=await api.get<{results:Array<{latitude:number;longitude:number}>}>(`/api/location/geocode?q=${encodeURIComponent(term)}`);const place=results[0];if(place)map.current?.easeTo({center:[place.longitude,place.latitude],zoom:12,duration:900});}catch{/* géocodage indisponible ou limité : la carte reste en l'état */}finally{setSearching(false)}};
 const enable=async()=>{setLocating(true);setEnableError(null);try{let p:GeolocationPosition;try{p=await locate()}catch(e){setGeoProblem(classifyGeoError(e));return}setGeoProblem(null);try{await api.patch('/api/users/me/location',{latitude:p.coords.latitude,longitude:p.coords.longitude,enabled:true,consent:true});await api.patch('/api/location/settings',{sharingEnabled:true,ghostMode:false,consent:true});await refresh(p);map.current?.easeTo({center:[p.coords.longitude,p.coords.latitude],zoom:13,duration:800})}catch(e){setEnableError(apiErrorMessage(e,'Activation impossible. Réessaie dans un instant.'))}}finally{setLocating(false)}};
 const locateMe=async()=>{setLocating(true);try{const p=await locate();setGeoProblem(null);map.current?.easeTo({center:[p.coords.longitude,p.coords.latitude],zoom:13,duration:800})}catch(e){setGeoProblem(classifyGeoError(e))}finally{setLocating(false)}};
 const status=computeMapStatus({loading,failed,sharingEnabled:Boolean(settings?.sharingEnabled),ghostMode:Boolean(settings?.ghostMode),visibleCount:visible.length});
 const retry=()=>{if(geoProblem){settings?.sharingEnabled?locateMe():enable()}else refresh()};
 const toggleNearbyNotify=()=>run('notify',async()=>{await api.patch('/api/location/nearby-notify',{enabled:!settings?.nearbyNotify});await refresh()},'Le réglage n’a pas été enregistré. Réessaie.');
 const setVisibility=(v:Settings['visibility'])=>run('visibility',async()=>{await api.patch('/api/location/settings',{visibility:v});await refresh()},'La visibilité n’a pas été modifiée. Réessaie.');
 return (
  <div className="relative h-[calc(100dvh-7.5rem)] min-h-[680px] w-full overflow-hidden rounded-[30px] bg-zinc-100 dark:bg-zinc-950 shadow-2xl">
   <div className="absolute inset-0"><div ref={el} className="h-full w-full" /></div>
   <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/10" />

   {/* Barre supérieure façon Instagram */}
   <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-4">
    <TopIconButton label="Retour" onClick={() => setActiveTab('Home')}><ChevronLeft className="h-6 w-6" /></TopIconButton>
    <button type="button" onClick={() => { if (query.trim()) void searchPlace(); else void refresh(); }} className="pointer-events-auto rounded-full bg-white/95 px-5 py-2.5 text-xs font-black text-app-black shadow-lg dark:bg-zinc-950/95 dark:text-white">Search this area</button>
    <div className="pointer-events-auto flex gap-2">
     <TopIconButton label="Rechercher" onClick={() => { setSheetOpen(true); window.setTimeout(() => searchInputRef.current?.focus(), 60); }}><Search className="h-5 w-5" /></TopIconButton>
     <TopIconButton label="Paramètres de localisation" onClick={() => setOpen(true)}><Settings className="h-5 w-5" /></TopIconButton>
     <TopIconButton label="Ajouter une note" onClick={() => setNoteOpen(true)}><StickyNote className="h-5 w-5" /></TopIconButton>
     <TopIconButton label="Lieux enregistrés" onClick={() => setShowSaved(true)}><Bookmark className="h-5 w-5" /></TopIconButton>
     <TopIconButton label="Plus d’actions sur la carte" onClick={() => setShowActions(true)}><MoreHorizontal className="h-5 w-5" /></TopIconButton>
     <TopIconButton label="Actualiser la carte" onClick={() => void refresh()}><RefreshCw className="h-5 w-5" /></TopIconButton>
     <TopIconButton label="Me localiser" onClick={locateMe} disabled={locating}><LocateFixed className={locating ? 'h-5 w-5 animate-pulse' : 'h-5 w-5'} /></TopIconButton>
    </div>
   </div>

   {(errors.places || errors.events) && <div role="alert" className="absolute inset-x-4 top-[80px] z-20 mx-auto max-w-lg rounded-2xl bg-red-50 px-4 py-2 text-xs font-bold text-red-700 shadow dark:bg-red-950/70 dark:text-red-200">{[errors.places, errors.events].filter(Boolean).join(' ')}</div>}
   {settings?.ghostMode && <div className="absolute left-1/2 top-[80px] z-30 -translate-x-1/2 rounded-full bg-zinc-950 px-4 py-2 text-xs font-black text-white"><EyeOff className="mr-2 inline h-4 w-4" />Mode fantôme · invisible</div>}
   {settings?.sharingEnabled && !settings?.ghostMode && reach && reach.scope !== 'none' && <div className="pointer-events-none absolute inset-x-4 bottom-[300px] z-20 mx-auto max-w-lg rounded-full bg-white/95 px-4 py-2 text-center text-xs font-bold text-app-black shadow-lg dark:bg-zinc-950/95 dark:text-white">Ta position est partagée avec {reach.count} personne{reach.count > 1 ? 's' : ''}{reach.openToStrangers ? ' et toute personne à proximité' : ''}</div>}
   {(geoProblem || status === 'error') && <MapStateNotice status="error" geoProblem={geoProblem} onRetry={retry} />}
   {!geoProblem && status === 'empty' && <MapStateNotice status="empty" onRetry={retry} />}
   {loading && <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"><div className="rounded-full bg-white px-5 py-3 text-xs font-black shadow-xl dark:bg-zinc-950">Recherche des personnes à proximité…</div></div>}
   {enableError && <p role="alert" className="absolute inset-x-4 bottom-[300px] z-30 mx-auto max-w-lg rounded-xl bg-red-50 px-4 py-2 text-center text-xs font-bold text-red-700">{enableError}</p>}

   {/* Feuille inférieure façon Instagram */}
   {sheetOpen && <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 w-full">
    <div className="pointer-events-auto mx-auto max-w-3xl max-h-[46%] overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white px-4 pb-5 pt-2 shadow-[0_-8px_30px_rgba(0,0,0,0.12)] dark:bg-zinc-950">
     <div className="relative mb-3 flex h-3 items-center justify-center">
      <button type="button" onClick={() => setSheetOpen(false)} aria-label="Masquer la liste" className="absolute right-0 grid h-7 w-7 place-items-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300"><X className="h-4 w-4" /></button>
      <span className="h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
     </div>
     <div className="flex items-center gap-2 rounded-full bg-zinc-100 px-4 py-2.5 dark:bg-zinc-900">
      <Search className="h-4 w-4 shrink-0 text-zinc-500" />
      <input ref={searchInputRef} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void searchPlace(); } }} placeholder="Search for friends..." className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" />
      <button type="button" onClick={() => setOpen(true)} aria-label="Position et confidentialité" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-app-black shadow-sm dark:bg-zinc-800 dark:text-white"><SlidersHorizontal className="h-4 w-4" /></button>
     </div>

     <div className="mt-3 flex items-center justify-between">
      <p className="text-sm font-black text-app-black dark:text-white">Près de toi <span className="ml-1 text-zinc-400">{visible.length}</span></p>
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white cursor-pointer">Position & confidentialité</button>
     </div>

     <div className="hide-scrollbar mt-1 max-h-36 overflow-y-auto">
      {visible.length === 0 ? (
       <p className="py-6 text-center text-xs text-zinc-500">Personne à proximité pour l’instant.</p>
      ) : visible.map((p) => (
       <button key={p.id} type="button" onClick={() => setSelected(p)} className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer">
        <span className="h-10 w-10 shrink-0 rounded-full p-[2px]" style={{ background: 'conic-gradient(from 180deg, #f9ce34, #ee2a7b, #6228d7, #f9ce34)' }}>
         <span className="block h-full w-full rounded-full bg-white p-[2px] dark:bg-zinc-950">
          {p.avatar ? <img src={p.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : <span className="grid h-full w-full place-items-center rounded-full bg-zinc-900 text-[11px] font-black text-white">{initials(p.name)}</span>}
         </span>
        </span>
        <span className="min-w-0 flex-1">
         <span className="block truncate text-sm font-bold text-app-black dark:text-white">{p.name}</span>
         <span className="block truncate text-xs text-zinc-500">{p.isActive ? `Maintenant · ${p.distanceLabel ?? 'à proximité'}` : p.distanceLabel ?? 'À proximité'}</span>
        </span>
        <Heart className={`h-5 w-5 shrink-0 ${p.isMutualFollow ? 'fill-red-500 text-red-500' : 'text-zinc-400'}`} />
       </button>
      ))}
     </div>

     {notes.length > 0 && (
      <div className="mt-2 border-t border-zinc-100 pt-2 dark:border-zinc-800">
       <p className="mb-1 text-xs font-black text-app-black dark:text-white">Notes près de toi <span className="text-zinc-400">{notes.length}</span></p>
       <div className="hide-scrollbar flex gap-2 overflow-x-auto">
        {notes.map((n) => <button key={n.id} type="button" onClick={() => setSheet({ kind: 'note', note: n })} className="shrink-0 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-left text-xs font-bold text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100"><span className="block text-[10px] text-amber-700 dark:text-amber-300">{n.author.name}</span>{n.text.length > 32 ? `${n.text.slice(0, 32)}…` : n.text}</button>)}
       </div>
      </div>
     )}

     {!settings?.sharingEnabled && !settings?.ghostMode && (
      <button type="button" disabled={locating} onClick={enable} className="mt-2 w-full rounded-2xl bg-zinc-200/80 px-5 py-3.5 text-sm font-black text-zinc-900 transition-colors hover:bg-zinc-300 disabled:opacity-50 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700">
       {locating ? 'Localisation…' : 'Activer ma localisation'}
      </button>
     )}
    </div>
   </div>}

   <AnimatePresence>{viewing && <Dialog onClose={closeSheet} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[70] flex items-center justify-center bg-black/80 p-4" label={`Story de ${viewing.name}`}><div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-zinc-950 text-white shadow-2xl"><button onClick={() => setViewing(null)} aria-label="Fermer la story" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/50"><X className="h-4 w-4" /></button>{viewing.type === 'video' ? <video src={viewing.img} controls autoPlay playsInline className="max-h-[70vh] w-full bg-black object-contain" /> : <img src={viewing.img} alt={viewing.caption ?? `Story de ${viewing.name}`} className="max-h-[70vh] w-full bg-black object-contain" />}<div className="p-4"><div className="font-black">{viewing.name}</div>{viewing.placeLabel && <div className="mt-0.5 text-xs text-white/60">{viewing.placeLabel} · zone approximative</div>}{viewing.caption && <p className="mt-2 text-sm text-white/85">{viewing.caption}</p>}</div></div></Dialog>}</AnimatePresence>

   <AnimatePresence>{placeSel && <Dialog onClose={closeSheet} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-50 max-h-[70%] overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label={placeSel.name}>
    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
    <div className="flex items-start gap-3">
     <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-zinc-100 text-2xl dark:bg-zinc-900">{placeCategory(placeSel.category).icon}</span>
     <div className="min-w-0 flex-1">
      <div className="flex items-start justify-between gap-2">
       <h2 className="text-lg font-black leading-tight text-app-black dark:text-white">{placeSel.name}</h2>
       <button onClick={() => setPlaceSel(null)} aria-label="Fermer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button>
      </div>
      <p className="mt-0.5 text-xs font-bold text-zinc-500">{placeCategory(placeSel.category).label}{placeSel.country ? ` · ${placeSel.country}` : ''} · 12,8k posts</p>
     </div>
    </div>
    {placeSel.description && <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{placeSel.description}</p>}
    <div className="mt-4 flex gap-2">
     <a href={`https://www.openstreetmap.org/directions?to=${placeSel.latitude},${placeSel.longitude}`} target="_blank" rel="noreferrer" aria-label="Itinéraire" className="grid h-11 w-11 place-items-center rounded-full border border-zinc-200 dark:border-zinc-800"><Navigation className="h-5 w-5" /></a>
     <button type="button" aria-label="Enregistrer ce lieu" onClick={() => setSavedPlaces((prev) => { const next = new Set(prev); if (next.has(placeSel.id)) next.delete(placeSel.id); else next.add(placeSel.id); return next; })} className="grid h-11 w-11 place-items-center rounded-full border border-zinc-200 dark:border-zinc-800"><Bookmark className={`h-5 w-5 ${savedPlaces.has(placeSel.id) ? 'fill-amber-400 text-amber-500' : ''}`} /></button>
     <span className="ml-auto pt-3 text-xs font-bold text-zinc-500">Voir des informations</span>
    </div>
    <div className="mt-5 flex gap-6 border-b border-zinc-200 dark:border-zinc-800"><button type="button" className="border-b-2 border-zinc-950 pb-2 text-sm font-black dark:border-white">Top</button><button type="button" className="pb-2 text-sm font-bold text-zinc-400">Recent</button></div>
    <div className="mt-3 grid grid-cols-3 gap-1">
     {(stories.length ? stories.slice(0, 6) : [0, 1, 2, 3, 4, 5]).map((item, i) => <div key={typeof item === 'object' ? item.id : i} className="aspect-square overflow-hidden rounded-md bg-gradient-to-br from-amber-100 via-rose-100 to-violet-100 dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-800">{typeof item === 'object' && item.img ? <img src={item.img} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-2xl">{placeCategory(placeSel.category).icon}</span>}</div>)}
    </div>
    <p className="mt-3 text-[11px] text-zinc-400">Lieu proposé par la communauté et validé par la modération.</p>
    <PlaceReportButton placeId={placeSel.id} />
   </Dialog>}</AnimatePresence>

   {proposing && <PlaceProposalDialog onClose={() => setProposing(false)} />}

   <AnimatePresence>{eventSel && <Dialog onClose={closeSheet} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-50 max-h-[70%] overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label={eventSel.title}>
    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
    <div className="flex items-start justify-between gap-2"><div><div className="text-xs font-black text-indigo-600">{formatEventDate(eventSel.startsAt)}{eventSel.status === 'cancelled' ? ' · annulé' : ''}</div><h2 className="mt-1 text-xl font-black">{eventSel.title}</h2></div><button onClick={() => setEventSel(null)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
    <p className="mt-1 text-xs text-zinc-500">{eventSel.locationLabel ?? 'Lieu approximatif'} · par {eventSel.organizer.name} · {eventSel.visibility === 'public' ? 'public' : eventSel.visibility === 'tribe' ? 'tribu' : 'amis'}</p>
    {eventSel.description && <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{eventSel.description}</p>}
    <p className="mt-3 text-xs font-bold">{eventSel.going} y vont · {eventSel.interested} intéressé{eventSel.interested > 1 ? 's' : ''}</p>
    {eventSel.status === 'active' && <div className="mt-4 flex gap-2" role="group" aria-label="Ma réponse">{(['going', 'interested'] as const).map((st) => <button key={st} disabled={busy.rsvp} aria-pressed={eventSel.myRsvp === st} onClick={() => rsvp(eventSel, eventSel.myRsvp === st ? null : st)} className={`flex-1 rounded-2xl py-3 text-sm font-black disabled:opacity-50 ${eventSel.myRsvp === st ? 'bg-zinc-200/80 text-zinc-900 dark:bg-zinc-800 dark:text-white' : 'border border-zinc-200 dark:border-zinc-800'}`}>{st === 'going' ? 'J’y vais' : 'Intéressé·e'}</button>)}</div>}
    {eventSel.isOrganizer && eventSel.status === 'active' && <button disabled={busy.cancel} onClick={() => cancelEvent(eventSel)} className="mt-3 w-full rounded-2xl border border-red-200 py-2.5 text-xs font-black text-red-600 disabled:opacity-50">{busy.cancel ? 'Annulation…' : 'Annuler l’événement'}</button>}
    {(errors.rsvp || errors.cancel) && <p role="alert" className="mt-3 text-xs font-bold text-red-600">{[errors.rsvp, errors.cancel].filter(Boolean).join(' ')}</p>}
   </Dialog>}</AnimatePresence>

   {creatingEvent && <EventCreateDialog places={places.map((p) => ({ id: p.id, name: p.name, category: p.category }))} onClose={() => setCreatingEvent(false)} onCreated={loadEvents} />}

   <AnimatePresence>{selected && <Dialog onClose={closeSheet} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label={`Profil de ${selected.name}`}>
    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
    <div className="flex items-start gap-4">
     <span className="h-20 w-20 shrink-0 rounded-full p-[3px]" style={{ background: 'conic-gradient(from 180deg, #f9ce34, #ee2a7b, #6228d7, #f9ce34)' }}><span className="block h-full w-full rounded-full bg-white p-[3px] dark:bg-zinc-950">{selected.avatar ? <img src={selected.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : <span className="grid h-full w-full place-items-center rounded-full bg-zinc-900 text-xl font-black text-white">{initials(selected.name)}</span>}</span></span>
     <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div><h2 className="truncate text-xl font-black">{selected.name}</h2><p className="text-sm text-zinc-500">@{selected.username}</p></div><button onClick={() => setSelected(null)} aria-label="Fermer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div><span className="mt-3 inline-block rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold dark:bg-zinc-900">{selected.distanceLabel ?? 'À proximité'}</span>{(selected.matchScore ?? 0) > 0 && <span className="ml-2 inline-block rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">{selected.matchScore}% d’affinité</span>}</div>
    </div>
    {selected.bio && <p className="mt-5 text-sm leading-6 text-zinc-600 dark:text-zinc-300">{selected.bio}</p>}
    <div className="mt-5 flex gap-2"><button onClick={() => openProfile(selected.id)} className="flex-1 rounded-2xl bg-zinc-200/80 py-3.5 text-sm font-black text-zinc-900 transition-colors hover:bg-zinc-300 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700">Voir le profil</button><button aria-label="Position protégée" className="grid h-14 w-14 place-items-center rounded-2xl border border-zinc-200 dark:border-zinc-800"><ShieldCheck className="h-5 w-5" /></button></div>
    <p className="mt-4 text-[11px] text-zinc-400">Position approximative uniquement. Les utilisateurs bloqués sont exclus côté serveur.</p>
   </Dialog>}</AnimatePresence>

   <AnimatePresence>{open && <Dialog onClose={closeSheet} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[60] flex items-end justify-center bg-black/50 md:items-center" labelledBy="loc-privacy-title"><motion.div initial={{ y: 40 }} animate={{ y: 0 }} className="max-h-[90%] w-full overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white p-5 shadow-2xl dark:bg-zinc-950 md:max-w-xl md:rounded-[30px]"><div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" /><div className="flex justify-between"><div><h2 id="loc-privacy-title" className="text-xl font-black">Location & confidentialité</h2><p className="mt-1 text-xs text-zinc-500">Tu décides qui peut te découvrir.</p></div><button onClick={() => setOpen(false)} aria-label="Fermer"><X /></button></div><div className="mt-5 space-y-2">{([['nobody', 'Moi uniquement'], ['friends', 'Mes amis'], ['friends_of_friends', 'Amis d’amis'], ['nearby', 'People Nearby'], ['everyone', 'Tout le monde']] as const).map(([v, label]) => <button key={v} disabled={busy.visibility} onClick={() => setVisibility(v)} className={`w-full rounded-2xl border p-4 text-left ${settings?.visibility === v ? 'border-zinc-950 bg-zinc-50 dark:border-white dark:bg-zinc-900' : 'border-zinc-200 dark:border-zinc-800'}`}><b>{label}</b><p className="mt-1 text-xs text-zinc-500">{v === 'nobody' ? 'Invisible' : v === 'friends' ? 'Connexions directes uniquement' : v === 'friends_of_friends' ? 'Ton réseau direct et de second degré' : v === 'nearby' ? 'Membres éligibles à proximité' : 'Tous les membres éligibles'}</p></button>)}</div>{settings?.sharingEnabled && settings?.visibility !== 'nobody' && <LocationAudienceSection mode={settings?.audienceMode ?? 'default'} onSaved={() => refresh()} />}<button role="switch" disabled={busy.notify} aria-checked={Boolean(settings?.nearbyNotify)} onClick={toggleNearbyNotify} className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-zinc-200 p-4 text-left disabled:opacity-60 dark:border-zinc-800"><span><b>Me prévenir quand quelqu’un est près de moi</b><span className="mt-1 block text-xs text-zinc-500">Notification locale, sans exposer ta position exacte.</span></span><span className={`h-6 w-11 rounded-full p-0.5 ${settings?.nearbyNotify ? 'bg-[#0095F6]' : 'bg-zinc-300'}`}><span className={`block h-5 w-5 rounded-full bg-white transition ${settings?.nearbyNotify ? 'translate-x-5' : ''}`} /></span></button></motion.div></Dialog>}</AnimatePresence>

   <AnimatePresence>{showActions && <Dialog onClose={() => setShowActions(false)} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-[55] rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label="Actions de la carte">
    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
    <div className="flex items-center justify-between"><h2 className="text-base font-black">Explorer la carte</h2><button onClick={() => setShowActions(false)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
    <p className="mt-4 text-[11px] font-black uppercase tracking-wide text-zinc-400">Filtrer les personnes</p>
    <div className="mt-2 flex gap-2">{([['all', 'Tous'], ['friends', 'Amis'], ['fof', 'Amis d’amis']] as const).map(([key, label]) => <button key={key} type="button" onClick={() => { setFilter(key); setShowActions(false); }} className={`rounded-full px-4 py-2 text-xs font-bold ${filter === key ? 'bg-zinc-200/80 text-zinc-900 dark:bg-zinc-800 dark:text-white' : 'bg-zinc-100 dark:bg-zinc-900'}`}>{label}</button>)}</div>
    <p className="mt-5 text-[11px] font-black uppercase tracking-wide text-zinc-400">Afficher</p>
    <div className="mt-2 grid grid-cols-2 gap-2">
     <button type="button" aria-pressed={showPlaces} onClick={() => setShowPlaces((v) => !v)} className={`rounded-2xl border p-3 text-left text-sm font-bold ${showPlaces ? 'border-zinc-950 dark:border-white' : 'border-zinc-200 dark:border-zinc-800'}`}>📍 Lieux</button>
     <button type="button" aria-pressed={showEvents} onClick={() => setShowEvents((v) => !v)} className={`rounded-2xl border p-3 text-left text-sm font-bold ${showEvents ? 'border-zinc-950 dark:border-white' : 'border-zinc-200 dark:border-zinc-800'}`}>📅 Événements</button>
     <button type="button" onClick={() => { setShowActions(false); setProposing(true); }} className="rounded-2xl border border-zinc-200 p-3 text-left text-sm font-bold dark:border-zinc-800">＋ Proposer un lieu</button>
     <button type="button" onClick={() => { setShowActions(false); setCreatingEvent(true); }} className="rounded-2xl border border-zinc-200 p-3 text-left text-sm font-bold dark:border-zinc-800">＋ Créer un événement</button>
    </div>
   </Dialog>}</AnimatePresence>

   <AnimatePresence>{showSaved && <Dialog onClose={() => setShowSaved(false)} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-[55] max-h-[60%] overflow-y-auto rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label="Lieux enregistrés">
    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
    <div className="flex items-center justify-between"><h2 className="text-base font-black">Enregistrés</h2><button onClick={() => setShowSaved(false)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
    {places.filter((p) => savedPlaces.has(p.id)).length === 0 ? (
     <p className="py-10 text-center text-sm text-zinc-500">Aucun lieu enregistré. Ouvre un lieu sur la carte et touche 🔖 pour l’ajouter ici.</p>
    ) : places.filter((p) => savedPlaces.has(p.id)).map((p) => (
     <button key={p.id} type="button" onClick={() => { setPlaceSel(p); setShowSaved(false); }} className="mt-2 flex w-full items-center gap-3 rounded-2xl border border-zinc-200 p-3 text-left dark:border-zinc-800"><span className="text-2xl">{placeCategory(p.category).icon}</span><span className="min-w-0 flex-1 truncate text-sm font-bold">{p.name}</span><Bookmark className="h-4 w-4 fill-amber-400 text-amber-500" /></button>
    ))}
   </Dialog>}</AnimatePresence>

   <AnimatePresence>{noteOpen && <Dialog onClose={() => setNoteOpen(false)} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-[55] rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label="Ajouter une note">
    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
    <div className="flex items-center justify-between"><h2 className="text-base font-black">Ajouter une note</h2><button onClick={() => setNoteOpen(false)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
    <p className="mt-1 text-xs text-zinc-500">Visible 24 h par tes amis mutuels, autour de ta position actuelle.</p>
    <textarea value={noteText} onChange={(e) => setNoteText(e.target.value.slice(0, 280))} rows={3} placeholder="Quelque chose à partager ici…" className="mt-3 w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm outline-none dark:border-zinc-800 dark:bg-zinc-900" />
    <div className="mt-1 flex justify-between text-[11px] text-zinc-400"><span>Position approximative</span><span>{noteText.length}/280</span></div>
    <button type="button" disabled={noteBusy || !noteText.trim()} onClick={() => void publishNote()} className="mt-3 w-full rounded-2xl bg-zinc-200/80 py-3 text-sm font-black text-zinc-900 disabled:opacity-50 dark:bg-zinc-800 dark:text-white">{noteBusy ? 'Publication…' : 'Publier la note'}</button>
    {(errors.notes) && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{errors.notes}</p>}
   </Dialog>}</AnimatePresence>

   <AnimatePresence>{noteSel && <Dialog onClose={closeSheet} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-[55] rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label={`Note de ${noteSel.author.name}`}>
    <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
    <div className="flex items-start justify-between gap-2"><div><p className="text-xs font-black text-amber-700 dark:text-amber-300">{noteSel.author.name} · {new Date(noteSel.createdAt).toLocaleString()}</p><h2 className="mt-1 text-lg font-black text-app-black dark:text-white">{noteSel.text}</h2></div><button onClick={closeSheet} aria-label="Fermer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
    <p className="mt-3 text-[11px] text-zinc-400">Note éphémère · disparaît le {new Date(noteSel.expiresAt).toLocaleDateString()}</p>
    {noteSel.userId === currentUser.id && <button type="button" onClick={() => void removeNote(noteSel)} className="mt-4 flex items-center gap-2 rounded-2xl border border-red-200 px-4 py-2.5 text-xs font-black text-red-600"><Trash2 className="h-4 w-4" /> Supprimer ma note</button>}
   </Dialog>}</AnimatePresence>
  </div>
 );
};
