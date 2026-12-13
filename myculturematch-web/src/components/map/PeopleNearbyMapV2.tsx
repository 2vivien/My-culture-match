import React,{useEffect,useMemo,useRef,useState}from'react';
import * as maplibregl from'maplibre-gl';
import type{Map as MapLibreMap,Marker}from'maplibre-gl';
import{AnimatePresence,motion}from'framer-motion';
import{Bookmark,ChevronLeft,LocateFixed,MoreHorizontal,Navigation,RefreshCw,Search,Settings,SlidersHorizontal,Trash2,X}from'lucide-react';
import{api}from'@/src/services/api';
import{connectCheckinsRealtime}from'@/src/services/locationRealtime';
import{CHECKIN_VISIBILITY_LABELS,locationCheckinsService,type CheckinVisibility,type LocationCheckin}from'@/src/services/locationCheckinsService';
import{savedPlacesService}from'@/src/services/savedPlacesService';
import{userService}from'@/src/services/userService';
import{searchPlaces}from'@/src/lib/placeSearch';
import type{MapPlace}from'@/src/types/place';
import{apiErrorMessage}from'@/src/lib/apiErrors';
import{useActionState}from'@/src/hooks/useActionState';
import{useSettings}from'@/src/hooks/useSettings';
import{useUIStore}from'@/src/stores/useUIStore';
import{useAppStore}from'@/src/stores/useAppStore';
import{Dialog}from'@/src/components/ui/Dialog';
import{LocationAudienceSection,type AudienceMode}from'./LocationAudienceSection';
import{MapAvatar}from'./friends/MapAvatar';
import{MapPersonBubble}from'./friends/MapPersonBubble';
import{MapPersonCard}from'./friends/MapPersonCard';
import{MapPersonRow}from'./friends/MapPersonRow';
import{MapPresenceAvatarStack}from'./friends/MapPresenceAvatarStack';
import{MapPresenceFilter}from'./friends/MapPresenceFilter';
import{useMapFriends,type MapPresenceFilterMode}from'./friends/useMapFriends';
import{MapStateNotice}from'./MapStateNotice';
import{PlaceProposalDialog}from'./PlaceProposalDialog';
import{PlaceReportButton}from'./PlaceReportButton';
import{ShareLinkCreatePanel}from'./ShareLinkCreatePanel';
import{MyShareLinks}from'./MyShareLinks';
import{placeCategory}from'@/src/lib/placeCategories';
import{checkinRemainingLabel,CHECKIN_GEO_MESSAGES,inspectGpsPosition,normalizeCheckinNote,validateCheckinDraft,type CheckinGeoProblem,type CheckinPoint}from'@/src/lib/checkinDraft';
import{classifyGeoError,computeMapStatus}from'@/src/lib/mapState';
import{getMapStyle}from'@/src/lib/mapStyle';
import{buildCheckinMarker,buildPlaceMarker,buildStoryMarker,clearMarkers,initials,syncMarkers}from'./mapMarkers';
import{coarsePositionQuery}from'@/src/lib/geoPrivacy';
import{DEFAULT_MAP_VIEWPORT,isValidViewport,readMapViewport,residenceFocus,saveMapViewport,type MapViewport}from'@/src/lib/mapViewport';
import{createLatestGuard}from'@/src/lib/latestGuard';
import maplibreWorkerUrl from'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import'maplibre-gl/dist/maplibre-gl.css';

// MapLibre 6 cherche son worker à côté du bundle pré-optimisé par Vite (404 en dev).
maplibregl.setWorkerUrl(maplibreWorkerUrl);

type StoryMarker={id:string;userId:string;name:string;avatar:string|null;img:string;type:'image'|'video';caption:string|null;latitude:number;longitude:number;placeLabel:string|null;viewed:boolean};
type Sheet=null|{kind:'checkin';checkin:LocationCheckin}|{kind:'place';place:MapPlace}|{kind:'story';story:StoryMarker}|{kind:'settings'};
type BubbleState={checkin:LocationCheckin;x:number;y:number;placement:'top'|'bottom'};
type Settings={audienceMode?:AudienceMode};
type ComposerStep='intro'|'source'|'preview';
/** État local de l'autorisation appareil, distinct de l'audience du check-in (donnée serveur). */
type PermissionState='unknown'|'granted'|'denied'|'unavailable';
const PERMISSION_LABELS:Record<PermissionState,string>={unknown:'inconnue',granted:'accordée',denied:'refusée',unavailable:'indisponible'};
const TopIconButton: React.FC<{ label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }> = ({ label, onClick, disabled, children }) => (
  <div className="pointer-events-auto group relative">
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className="grid h-11 w-11 place-items-center rounded-full bg-white/95 text-app-black shadow-lg transition-colors hover:bg-white dark:bg-zinc-950/95 dark:text-white dark:hover:bg-zinc-900 disabled:opacity-50">{children}</button>
    <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-zinc-950 px-2.5 py-1 text-[10px] font-bold text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 dark:bg-white dark:text-black">{label}</span>
  </div>
);

const locate=()=>new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000,maximumAge:15000}));

export const PeopleNearbyMapV2:React.FC=()=>{
  const{busy,errors,run,setError}=useActionState();
  const{autoplayVideos}=useSettings();
  const el=useRef<HTMLDivElement>(null),checkinMarkers=useRef(new Map<string,Marker>()),previewMarkers=useRef(new Map<string,Marker>()),searchInputRef=useRef<HTMLInputElement>(null),map=useRef<MapLibreMap|null>(null),storyMarkers=useRef(new Map<string,Marker>()),placeMarkers=useRef(new Map<string,Marker>()),initialCentered=useRef(false);
  const[checkins,setCheckins]=useState<LocationCheckin[]>([]),[myCheckin,setMyCheckin]=useState<LocationCheckin|null>(null),[settings,setSettings]=useState<Settings|null>(null),[sheet,setSheet]=useState<Sheet>(null),[loading,setLoading]=useState(true),[locating,setLocating]=useState(false),[query,setQuery]=useState(''),[searching,setSearching]=useState(false);
  const selected=sheet?.kind==='checkin'?sheet.checkin:null,placeSel=sheet?.kind==='place'?sheet.place:null,viewing=sheet?.kind==='story'?sheet.story:null,open=sheet?.kind==='settings';
  const closeSheet=()=>setSheet(null),setSelected=(c:LocationCheckin|null)=>setSheet(c?{kind:'checkin',checkin:c}:null),setPlaceSel=(pl:MapPlace|null)=>setSheet(pl?{kind:'place',place:pl}:null),setViewing=(st:StoryMarker|null)=>setSheet(st?{kind:'story',story:st}:null),setOpen=(o:boolean)=>setSheet(o?{kind:'settings'}:null);
  const[failed,setFailed]=useState(false),[stories,setStories]=useState<StoryMarker[]>([]),[places,setPlaces]=useState<MapPlace[]>([]),[showPlaces,setShowPlaces]=useState(true),[proposing,setProposing]=useState(false),placesGuard=useRef(createLatestGuard()).current,[savedPlaces,setSavedPlaces]=useState<MapPlace[]>([]),[showSaved,setShowSaved]=useState(false),[showActions,setShowActions]=useState(false),[sheetOpen,setSheetOpen]=useState(false),[presenceFilter,setPresenceFilter]=useState<MapPresenceFilterMode>('all'),[showShareLinks,setShowShareLinks]=useState(false);
  const[bubble,setBubble]=useState<BubbleState|null>(null);
  const bubbleRef=useRef<BubbleState|null>(null);bubbleRef.current=bubble;
  const bubbleTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  // Desktop uniquement (survol souris) : sur mobile tactile, tap → fiche du bas, inchangé.
  const hoverCapable=useMemo(()=>typeof window!=='undefined'&&window.matchMedia('(hover: hover) and (pointer: fine)').matches,[]);
  const cancelBubbleClose=()=>{if(bubbleTimer.current){clearTimeout(bubbleTimer.current);bubbleTimer.current=null}};
  const closeBubble=()=>{cancelBubbleClose();setBubble(null)};
  const scheduleBubbleClose=()=>{cancelBubbleClose();bubbleTimer.current=setTimeout(()=>setBubble(null),200)};
  const bubbleAt=(c:LocationCheckin):BubbleState|null=>{const m=map.current;if(!m)return null;const p=m.project([c.longitude,c.latitude]);const w=el.current?.clientWidth??window.innerWidth;const x=Math.min(Math.max(p.x,168),Math.max(168,w-168));return{checkin:c,x,y:p.y,placement:p.y<200?'bottom':'top'}};
  const openBubble=(c:LocationCheckin)=>{cancelBubbleClose();const b=bubbleAt(c);if(b)setBubble(b)};
  useEffect(()=>()=>cancelBubbleClose(),[]);
  const[composer,setComposer]=useState<ComposerStep|null>(null),[draftPoint,setDraftPoint]=useState<CheckinPoint|null>(null),[draftNote,setDraftNote]=useState(''),[draftVisibility,setDraftVisibility]=useState<CheckinVisibility>('none'),[manualPick,setManualPick]=useState(false),[permission,setPermission]=useState<PermissionState>('unknown'),[geoProblem,setGeoProblem]=useState<CheckinGeoProblem|null>(null);
  const editing=useRef(false);
  const setActiveTab=useUIStore(st=>st.setActiveTab),setSelectedProfileUserId=useAppStore(st=>st.setSelectedProfileUserId),currentUser=useAppStore(st=>st.currentUser);
  const{friendIds}=useMapFriends(checkins.map(c=>c.userId),currentUser.id);
  const friendCheckinsCount=checkins.filter(c=>friendIds.has(c.userId)).length;
  const visibleCheckins=presenceFilter==='friends'?checkins.filter(c=>friendIds.has(c.userId)):checkins;
  const markerCheckins=presenceFilter==='friends'?checkins.filter(c=>c.userId===currentUser.id||friendIds.has(c.userId)):checkins;
  const openProfile=(id:string)=>{setSelectedProfileUserId(id);setActiveTab('Profil');setSelected(null)};
  // Le centre de la zone est celui de la carte explorée, jamais la position personnelle ni la résidence IP.
  const refresh=async(center?:CheckinPoint)=>{setLoading(true);try{const c=center??map.current?.getCenter()??readMapViewport()??DEFAULT_MAP_VIEWPORT;const point=center??{lat:c.lat,lon:('lon' in c ? c.lon : c.lng)};const[list,mine,st,sc]=await Promise.all([locationCheckinsService.list(point.lat,point.lon).catch(()=>null),locationCheckinsService.me().catch(()=>null),api.get<{stories:StoryMarker[]}>('/api/location/stories'+coarsePositionQuery({latitude:point.lat,longitude:point.lon})).catch(()=>({stories:[] as StoryMarker[]})),api.get<{settings:Settings}>('/api/location/settings').catch(()=>({settings:null}))]);setFailed(list===null);const rows=list??[];let merged=mine&&!rows.some(x=>x.userId===mine.userId)?[mine,...rows]:rows;if(import.meta.env.DEV){const{buildDevMockCheckins}=await import('./friends/devMockFriends');const seen=new Set(merged.map(x=>x.userId));merged=[...merged,...buildDevMockCheckins(point).filter(m=>!seen.has(m.userId))];}setMyCheckin(mine);setCheckins(merged);setStories(st.stories??[]);setSettings(sc.settings)}finally{setLoading(false)}};
  useEffect(()=>{void refresh()},[]);
  const refreshRef=useRef(refresh);refreshRef.current=refresh;
  // Relecture sur changement de check-ins : aucun heartbeat, aucune écriture GPS déclenchée ici.
  useEffect(()=>connectCheckinsRealtime(()=>{void refreshRef.current()}),[]);
  useEffect(()=>{let cancelled=false;savedPlacesService.list().then((list)=>{if(!cancelled)setSavedPlaces(list)}).catch((e)=>{if(!cancelled)setError('saved',apiErrorMessage(e,'Impossible de charger les lieux enregistrés.'))});return()=>{cancelled=true}},[setError]);
  const toggleSaved=async(place:MapPlace)=>{const isSaved=savedPlaces.some(p=>p.id===place.id);await run('saved',async()=>{if(isSaved)await savedPlacesService.remove(place.id);else await savedPlacesService.add(place.id);setSavedPlaces(await savedPlacesService.list())},'La sauvegarde du lieu a échoué. Réessaie.')};
  useEffect(()=>{if(!el.current)return;const v=readMapViewport();const m=new maplibregl.Map({container:el.current,style:getMapStyle(),center:v?[v.lng,v.lat]:[DEFAULT_MAP_VIEWPORT.lng,DEFAULT_MAP_VIEWPORT.lat],zoom:v?v.zoom:DEFAULT_MAP_VIEWPORT.zoom,attributionControl:false,cooperativeGestures:false});m.addControl(new maplibregl.NavigationControl({showCompass:false}),'bottom-right');m.addControl(new maplibregl.AttributionControl({compact:true}),'bottom-left');map.current=m;return()=>m.remove()},[]);
  // Persistance du centre d'exploration uniquement : aucun write de position ni de check-in sur moveend.
  useEffect(()=>{const m=map.current;if(!m)return;let timer:ReturnType<typeof setTimeout>|undefined;const persist=()=>{clearTimeout(timer);timer=setTimeout(()=>{const c=m.getCenter();saveMapViewport({lng:c.lng,lat:c.lat,zoom:m.getZoom()})},400)};m.on('moveend',persist);return()=>{clearTimeout(timer);m.off('moveend',persist)}},[]);
  // Bulle desktop : reprojection à chaque déplacement/zoom de la carte pendant le survol.
  useEffect(()=>{const m=map.current;if(!m)return;const update=()=>{const b=bubbleRef.current;if(!b)return;const next=bubbleAt(b.checkin);if(next)setBubble(next)};m.on('move',update);return()=>{m.off('move',update)}},[]);
  // La personne survolée a disparu des marqueurs → fermeture propre de la bulle.
  useEffect(()=>{const b=bubbleRef.current;if(b&&!markerCheckins.some(c=>c.userId===b.checkin.userId))closeBubble()},[markerCheckins]);
  // #338 : au premier affichage sans viewport, la résidence (ville > région > pays) ne cadre que la caméra.
  // Aucun GPS, aucun marqueur, aucune écriture de check-in ; les visites suivantes restaurent le viewport.
  useEffect(()=>{
    if(readMapViewport()||initialCentered.current)return;
    let cancelled=false;
    (async()=>{
      try{
        const me=await userService.fetchCurrentUser();
        const focus=residenceFocus(me);
        if(!focus||cancelled||initialCentered.current||readMapViewport())return;
        const results=await searchPlaces(focus.query,1);
        const first=results[0];
        if(!first||cancelled||initialCentered.current||readMapViewport())return;
        const vp:MapViewport={lng:first.longitude,lat:first.latitude,zoom:focus.zoom};
        if(!isValidViewport(vp))return;
        initialCentered.current=true;
        map.current?.jumpTo({center:[vp.lng,vp.lat],zoom:vp.zoom});
        saveMapViewport(vp);
        void refreshRef.current({lat:vp.lat,lon:vp.lng});
      }catch{/* résidence absente ou géocodage indisponible : fallback global silencieux */}
    })();
    return()=>{cancelled=true};
  },[]);
  useEffect(()=>{const m=map.current;if(!m)return;syncMarkers(m,checkinMarkers.current,markerCheckins.map(c=>({key:`c:${c.userId}:${c.updatedAt}:${friendIds.has(c.userId)?'ami':'prs'}`,lngLat:[c.longitude,c.latitude] as [number,number],build:()=>buildCheckinMarker({name:c.name,avatar:c.avatar,note:c.note,isSelf:c.userId===currentUser.id,isFriend:friendIds.has(c.userId)}),onClick:()=>{if(hoverCapable&&c.userId!==currentUser.id){closeBubble();openProfile(c.userId)}else setSelected(c)},onMouseEnter:hoverCapable&&c.userId!==currentUser.id?()=>openBubble(c):undefined,onMouseLeave:hoverCapable&&c.userId!==currentUser.id?scheduleBubbleClose:undefined})))},[markerCheckins,friendIds,currentUser.id,hoverCapable]);
  // Aperçu : marqueur temporaire au point choisi, avant toute confirmation.
  useEffect(()=>{const m=map.current;if(!m)return;syncMarkers(m,previewMarkers.current,composer==='preview'&&draftPoint?[{key:`preview:${draftPoint.lat}:${draftPoint.lon}`,lngLat:[draftPoint.lon,draftPoint.lat] as [number,number],build:()=>buildCheckinMarker({name:currentUser.name,avatar:currentUser.avatar,note:normalizeCheckinNote(draftNote),isSelf:true})}]:[])},[composer,draftPoint,draftNote,currentUser.name,currentUser.avatar]);
  useEffect(()=>{const m=map.current;if(!m)return;syncMarkers(m,storyMarkers.current,stories.map((st)=>({key:`s:${st.id}:${st.viewed}`,lngLat:[st.longitude,st.latitude] as [number,number],build:()=>buildStoryMarker(st),onClick:()=>{setViewing(st);api.post(`/api/stories/${st.id}/view`).catch(()=>undefined);setStories((cur)=>cur.map((x)=>x.id===st.id?{...x,viewed:true}:x))}})))},[stories]);
  useEffect(()=>{const m=map.current;if(!m||!showPlaces){setPlaces([]);return}let timer:ReturnType<typeof setTimeout>|undefined;const load=()=>{const isLatest=placesGuard.begin();const c=m.getCenter();api.get<{places:MapPlace[]}>(`/api/places?lat=${c.lat}&lon=${c.lng}&radiusKm=25`).then(r=>{if(isLatest()){setPlaces(r.places??[]);setError('places',null)}}).catch(e=>{if(isLatest())setError('places',apiErrorMessage(e,'Impossible de charger les lieux de cette zone.'))})};const onMove=()=>{clearTimeout(timer);timer=setTimeout(load,600)};load();m.on('moveend',onMove);return()=>{placesGuard.cancel();clearTimeout(timer);m.off('moveend',onMove)}},[showPlaces]);
  useEffect(()=>{const m=map.current;if(!m)return;syncMarkers(m,placeMarkers.current,showPlaces?places.map(pl=>{const cat=placeCategory(pl.category);return{key:`l:${pl.id}`,lngLat:[pl.longitude,pl.latitude] as [number,number],build:()=>buildPlaceMarker(`${cat.label} : ${pl.name}`,cat.icon),onClick:()=>setPlaceSel(pl)}}):[])},[places,showPlaces]);
  useEffect(()=>()=>{clearMarkers(checkinMarkers.current);clearMarkers(previewMarkers.current);clearMarkers(storyMarkers.current);clearMarkers(placeMarkers.current)},[]);
  // Placement manuel : un tap sur la carte pose le point de l'aperçu, sans GPS.
  useEffect(()=>{const m=map.current;if(!m||!manualPick)return;const onClick=(e:maplibregl.MapMouseEvent)=>{setDraftPoint({lat:e.lngLat.lat,lon:e.lngLat.lng});setManualPick(false);setGeoProblem(null);setComposer('preview')};m.on('click',onClick);return()=>{m.off('click',onClick)}},[manualPick]);
  const searchPlace=async()=>{const term=query.trim();if(!term||searching)return;setSearching(true);try{const person=checkins.find(p=>`${p.name} ${p.username}`.toLowerCase().includes(term.toLowerCase()));if(person){setSelected(person);map.current?.easeTo({center:[person.longitude,person.latitude],zoom:13,duration:700});return;}const{results}=await api.get<{results:Array<{latitude:number;longitude:number}>}>(`/api/location/geocode?q=${encodeURIComponent(term)}`);const place=results[0];if(place)map.current?.easeTo({center:[place.longitude,place.latitude],zoom:12,duration:900})}catch{/* géocodage indisponible : la carte reste en l'état */}finally{setSearching(false)}};
  const resetDraft=()=>{setDraftPoint(null);setDraftNote('');setDraftVisibility('none');setManualPick(false);setGeoProblem(null);setError('checkin',null)};
  const openComposer=()=>{editing.current=false;resetDraft();setComposer('intro')};
  const startGps=async()=>{setGeoProblem(null);if(typeof navigator==='undefined'||!navigator.geolocation){setPermission('unavailable');setGeoProblem('unsupported');return}try{const p=await new Promise<GeolocationPosition>((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000,maximumAge:0}));setPermission('granted');const problem=inspectGpsPosition(p);if(problem){setGeoProblem(problem);return}setDraftPoint({lat:p.coords.latitude,lon:p.coords.longitude});setComposer('preview')}catch(e){const problem=classifyGeoError(e);setPermission(problem==='denied'?'denied':'unavailable');setGeoProblem(problem)}};
  const startManual=()=>{setGeoProblem(null);setPermission('unknown');setDraftPoint(null);setManualPick(true);setComposer('preview')};
  const startEdit=(c:LocationCheckin)=>{editing.current=true;setDraftPoint({lat:c.latitude,lon:c.longitude});setDraftNote(c.note??'');setDraftVisibility(c.visibility??'none');setManualPick(false);setGeoProblem(null);setError('checkin',null);setComposer('preview')};
  const publish=async()=>{const note=normalizeCheckinNote(draftNote);const problem=validateCheckinDraft({point:draftPoint,note,visibility:draftVisibility});if(problem){setError('checkin',problem);return}if(!draftPoint)return;await run('checkin',async()=>{const created=await locationCheckinsService.publish({latitude:draftPoint.lat,longitude:draftPoint.lon,note,visibility:draftVisibility});setMyCheckin(created);setCheckins((cur)=>[...cur.filter((x)=>x.userId!==created.userId),created]);setComposer(null);resetDraft();await refresh({lat:created.latitude,lon:created.longitude})},'La publication a échoué. Ton aperçu est conservé.')};
  const removeMine=async(c:LocationCheckin)=>{await run('checkinRemove',async()=>{await locationCheckinsService.remove();setMyCheckin(null);setCheckins((cur)=>cur.filter((x)=>x.userId!==c.userId));setSheet(null);await refresh()},'Le retrait a échoué. Ta présence est encore affichée.')};
  const locateMe=async()=>{setLocating(true);try{const p=await locate();setGeoProblem(null);map.current?.easeTo({center:[p.coords.longitude,p.coords.latitude],zoom:13,duration:800})}catch(e){setGeoProblem(classifyGeoError(e))}finally{setLocating(false)}};
  const status=computeMapStatus({loading,failed,checkinCount:checkins.length});
  const retry=()=>{void refresh()};
  return (
   <div className="relative h-[calc(100dvh-7.5rem)] min-h-[680px] w-full overflow-hidden rounded-[30px] bg-zinc-100 dark:bg-zinc-950 shadow-2xl">
    <div className="absolute inset-0"><div ref={el} className="h-full w-full" /></div>
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/10" />

    {/* Barre supérieure façon Instagram */}
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-4">
     <TopIconButton label="Retour" onClick={() => setActiveTab('Home')}><ChevronLeft className="h-6 w-6" /></TopIconButton>
     <button type="button" onClick={() => void refresh()} className="pointer-events-auto rounded-full bg-white/95 px-5 py-2.5 text-xs font-black text-app-black shadow-lg dark:bg-zinc-950/95 dark:text-white">Search this area</button>
     <div className="pointer-events-auto flex gap-2">
      <TopIconButton label="Rechercher" onClick={() => { setSheetOpen(true); window.setTimeout(() => searchInputRef.current?.focus(), 60); }}><Search className="h-5 w-5" /></TopIconButton>
      <TopIconButton label="Confidentialité de la présence" onClick={() => setOpen(true)}><Settings className="h-5 w-5" /></TopIconButton>
      <TopIconButton label="Lieux enregistrés" onClick={() => setShowSaved(true)}><Bookmark className="h-5 w-5" /></TopIconButton>
      <TopIconButton label="Plus d’actions sur la carte" onClick={() => setShowActions(true)}><MoreHorizontal className="h-5 w-5" /></TopIconButton>
      <TopIconButton label="Actualiser la carte" onClick={() => void refresh()}><RefreshCw className="h-5 w-5" /></TopIconButton>
      <TopIconButton label="Me localiser" onClick={locateMe} disabled={locating}><LocateFixed className={locating ? 'h-5 w-5 animate-pulse' : 'h-5 w-5'} /></TopIconButton>
     </div>
    </div>

    {(errors.places || errors.saved) && <div role="alert" className="absolute inset-x-4 top-[80px] z-20 mx-auto max-w-lg rounded-2xl bg-red-50 px-4 py-2 text-xs font-bold text-red-700 shadow dark:bg-red-950/70 dark:text-red-200">{[errors.places, errors.saved].filter(Boolean).join(' ')}</div>}
    {geoProblem && !composer && <div role="alert" className="absolute inset-x-4 top-[80px] z-30 mx-auto max-w-lg rounded-2xl bg-amber-50 p-3 text-xs font-bold text-amber-900 dark:bg-amber-950/80 dark:text-amber-100"><b>{CHECKIN_GEO_MESSAGES[geoProblem].title}</b> · {CHECKIN_GEO_MESSAGES[geoProblem].hint}<button type="button" onClick={() => setGeoProblem(null)} className="ml-2 underline">Fermer</button></div>}
    {status === 'error' && <MapStateNotice onRetry={retry} />}
    {loading && <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center"><div className="rounded-full bg-white px-5 py-3 text-xs font-black shadow-xl dark:bg-zinc-950">Recherche des présences partagées…</div></div>}

    {!sheetOpen && !loading && (presenceFilter==='friends' ? friendCheckinsCount : visibleCheckins.length) > 0 && <MapPresenceAvatarStack checkins={visibleCheckins} onOpen={() => setSheetOpen(true)} />}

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

      <MapPresenceFilter value={presenceFilter} onChange={setPresenceFilter} allCount={checkins.length} friendsCount={friendCheckinsCount} />

      <div className="mt-3 flex items-center justify-end">
       <button type="button" onClick={() => setOpen(true)} className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white cursor-pointer">Position & confidentialité</button>
      </div>

      <div className="hide-scrollbar mt-1 max-h-36 overflow-y-auto">
       {visibleCheckins.map((c) => (
        <MapPersonRow key={`${c.userId}:${c.updatedAt}`} checkin={c} isSelf={c.userId===currentUser.id} isFriend={friendIds.has(c.userId)} onSelect={setSelected} />
       ))}
      </div>

      <button type="button" onClick={() => myCheckin?setSelected(myCheckin):openComposer()} className="mt-2 w-full rounded-2xl bg-zinc-200/80 px-5 py-3.5 text-sm font-black text-zinc-900 transition-colors hover:bg-zinc-300 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700">
       {myCheckin?'Voir ma présence':'Partager ma position'}
      </button>
     </div>
    </div>}

    <AnimatePresence>{viewing && <Dialog onClose={closeSheet} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[70] flex items-center justify-center bg-black/80 p-4" label={`Story de ${viewing.name}`}><div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-zinc-950 text-white shadow-2xl"><button onClick={() => setViewing(null)} aria-label="Fermer la story" className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-black/50"><X className="h-4 w-4" /></button>{viewing.type === 'video' ? <video src={viewing.img} controls autoPlay={autoplayVideos} playsInline className="max-h-[70vh] w-full bg-black object-contain" /> : <img src={viewing.img} alt={viewing.caption ?? `Story de ${viewing.name}`} className="max-h-[70vh] w-full bg-black object-contain" />}<div className="p-4"><div className="font-black">{viewing.name}</div>{viewing.placeLabel && <div className="mt-0.5 text-xs text-white/60">{viewing.placeLabel} · zone approximative</div>}{viewing.caption && <p className="mt-2 text-sm text-white/85">{viewing.caption}</p>}</div></div></Dialog>}</AnimatePresence>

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
      <button type="button" aria-label="Enregistrer ce lieu" disabled={busy.saved} onClick={() => void toggleSaved(placeSel)} className="grid h-11 w-11 place-items-center rounded-full border border-zinc-200 disabled:opacity-50 dark:border-zinc-800"><Bookmark className={`h-5 w-5 ${savedPlaces.some(p => p.id === placeSel.id) ? 'fill-amber-400 text-amber-500' : ''}`} /></button>
      <span className="ml-auto pt-3 text-xs font-bold text-zinc-500">Voir des informations</span>
     </div>
     {errors.saved && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{errors.saved}</p>}
     <div className="mt-5 flex gap-6 border-b border-zinc-200 dark:border-zinc-800"><button type="button" className="border-b-2 border-zinc-950 pb-2 text-sm font-black dark:border-white">Top</button><button type="button" className="pb-2 text-sm font-bold text-zinc-400">Recent</button></div>
     <div className="mt-3 grid grid-cols-3 gap-1">
      {(stories.length ? stories.slice(0, 6) : [0, 1, 2, 3, 4, 5]).map((item, i) => <div key={typeof item === 'object' ? item.id : i} className="aspect-square overflow-hidden rounded-md bg-gradient-to-br from-amber-100 via-rose-100 to-violet-100 dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-800">{typeof item === 'object' && item.img ? <img src={item.img} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-2xl">{placeCategory(placeSel.category).icon}</span>}</div>)}
     </div>
     <p className="mt-3 text-[11px] text-zinc-400">Lieu proposé par la communauté et validé par la modération.</p>
     <PlaceReportButton placeId={placeSel.id} />
    </Dialog>}</AnimatePresence>

    {proposing && <PlaceProposalDialog onClose={() => setProposing(false)} />}

    <AnimatePresence>{selected && <Dialog onClose={closeSheet} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-50 rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label={`Présence de ${selected.name}`}>
     <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
     {selected.userId===currentUser.id ? (<>
     <div className="flex items-start gap-4">
      <MapAvatar name={selected.name} avatar={selected.avatar} className="h-16 w-16 text-xl" />
      <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><div><h2 className="truncate text-xl font-black">{selected.name}</h2><p className="text-sm text-zinc-500">@{selected.username}{friendIds.has(selected.userId)&&selected.userId!==currentUser.id&&<span className="ml-2 rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 align-middle text-[10px] font-black text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">Ami</span>}</p></div><button onClick={() => setSelected(null)} aria-label="Fermer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div></div>
     </div>
     {selected.note && <p className="mt-4 text-sm leading-6 text-zinc-700 dark:text-zinc-200">{selected.note}</p>}
       <p className="mt-4 text-xs font-bold text-zinc-500">Audience : {CHECKIN_VISIBILITY_LABELS[selected.visibility??'none']} · {checkinRemainingLabel(selected.expiresAt)}</p>
       <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => startEdit(selected)} className="flex-1 rounded-2xl bg-zinc-200/80 py-3.5 text-sm font-black text-zinc-900 dark:bg-zinc-800 dark:text-white">Modifier</button>
        <button type="button" disabled={busy.checkinRemove} onClick={() => void removeMine(selected)} className="flex-1 flex items-center justify-center gap-2 rounded-2xl border border-red-200 px-4 py-3.5 text-sm font-black text-red-600 disabled:opacity-50"><Trash2 className="h-4 w-4" />Retirer ma présence</button>
       </div>
       {errors.checkinRemove && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{errors.checkinRemove}</p>}
       <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <ShareLinkCreatePanel point={{lat:selected.latitude,lon:selected.longitude}} />
        <div className="mt-4"><MyShareLinks /></div>
       </div>
     </>) : (
      <MapPersonCard checkin={selected} isFriend={friendIds.has(selected.userId)} onOpen={() => openProfile(selected.userId)} onClose={() => setSelected(null)} />
     )}
    </Dialog>}</AnimatePresence>

    <AnimatePresence>{open && <Dialog onClose={closeSheet} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[60] flex items-end justify-center bg-black/50 md:items-center" labelledBy="loc-privacy-title"><motion.div initial={{ y: 40 }} animate={{ y: 0 }} className="max-h-[90%] w-full overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white p-5 shadow-2xl dark:bg-zinc-950 md:max-w-xl md:rounded-[30px]"><div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" /><div className="flex justify-between"><div><h2 id="loc-privacy-title" className="text-xl font-black">Position & confidentialité</h2><p className="mt-1 text-xs text-zinc-500">Le partage est volontaire : rien n’est publié sans confirmation.</p></div><button onClick={() => setOpen(false)} aria-label="Fermer"><X /></button></div><LocationAudienceSection mode={settings?.audienceMode ?? 'default'} onSaved={() => refresh()} /></motion.div></Dialog>}</AnimatePresence>

    <AnimatePresence>{showActions && <Dialog onClose={() => { setShowActions(false); setShowShareLinks(false); }} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-[55] max-h-[70%] overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label={showShareLinks ? 'Mes liens privés' : 'Actions de la carte'}>
     <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
     {showShareLinks ? (
      <MyShareLinks onBack={() => setShowShareLinks(false)} />
     ) : (
      <>
       <div className="flex items-center justify-between"><h2 className="text-base font-black">Explorer la carte</h2><button onClick={() => setShowActions(false)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
       <p className="mt-5 text-[11px] font-black uppercase tracking-wide text-zinc-400">Afficher</p>
       <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={showPlaces} onClick={() => setShowPlaces((v) => !v)} className={`rounded-2xl border p-3 text-left text-sm font-bold ${showPlaces ? 'border-zinc-950 dark:border-white' : 'border-zinc-200 dark:border-zinc-800'}`}>📍 Lieux</button>
        <button type="button" onClick={() => { setShowActions(false); setProposing(true); }} className="rounded-2xl border border-zinc-200 p-3 text-left text-sm font-bold dark:border-zinc-800">＋ Proposer un lieu</button>
       </div>
       <button type="button" onClick={() => setShowShareLinks(true)} className="mt-2 w-full rounded-lg border border-zinc-200 p-3 text-left text-sm font-bold dark:border-zinc-800">Mes liens privés</button>
      </>
     )}
    </Dialog>}</AnimatePresence>

    <AnimatePresence>{showSaved && <Dialog onClose={() => setShowSaved(false)} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-[55] max-h-[60%] overflow-y-auto rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label="Lieux enregistrés">
     <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
     <div className="flex items-center justify-between"><h2 className="text-base font-black">Enregistrés</h2><button onClick={() => setShowSaved(false)} aria-label="Fermer" className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
     {savedPlaces.length === 0 ? (
      <p className="py-10 text-center text-sm text-zinc-500">Aucun lieu enregistré. Ouvre un lieu sur la carte et touche 🔖 pour l’ajouter ici.</p>
     ) : savedPlaces.map((p) => (
      <button key={p.id} type="button" onClick={() => { setPlaceSel(p); setShowSaved(false); }} className="mt-2 flex w-full items-center gap-3 rounded-2xl border border-zinc-200 p-3 text-left dark:border-zinc-800"><span className="text-2xl">{placeCategory(p.category).icon}</span><span className="min-w-0 flex-1 truncate text-sm font-bold">{p.name}</span><Bookmark className="h-4 w-4 fill-amber-400 text-amber-500" /></button>
     ))}
    </Dialog>}</AnimatePresence>

    <AnimatePresence>{composer && <Dialog onClose={() => { setComposer(null); resetDraft(); }} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} className="absolute inset-x-0 bottom-0 z-[58] max-h-[80%] overflow-y-auto hide-scrollbar rounded-t-[28px] bg-white p-5 pb-8 shadow-2xl dark:bg-zinc-950" label="Partager ma position">
     <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
     <div className="flex items-start justify-between gap-2"><div><h2 className="text-base font-black">{composer==='intro'?'Partager ta présence':composer==='source'?'Choisir la source':'Aperçu de ta présence'}</h2><p className="mt-1 text-xs text-zinc-500">{composer==='intro'?'Étape 1 sur 3':composer==='source'?'Étape 2 sur 3':'Étape 3 sur 3'}</p></div><button onClick={() => { setComposer(null); resetDraft(); }} aria-label="Fermer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button></div>
     {composer==='intro' && <>
      <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-300">Tu choisis de partager ta présence. Ton point et ton mot seront visibles selon ton audience et disparaîtront après 24 heures. Rien n'est partagé tant que tu ne confirmes pas la publication.</p>
      <button type="button" onClick={() => setComposer('source')} className="mt-4 w-full rounded-2xl bg-zinc-950 py-3.5 text-sm font-black text-white dark:bg-white dark:text-black">Continuer</button>
     </>}
     {composer==='source' && <>
      <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-300">Donner l’autorisation ne publie rien : seul le bouton « Publier » de l’aperçu enverra ton point. Aucun suivi en arrière-plan.</p>
      <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-zinc-400">Autorisation appareil : {PERMISSION_LABELS[permission]}</p>
      <button type="button" disabled={locating} onClick={() => void startGps()} className="mt-3 w-full rounded-2xl bg-zinc-200/80 py-3.5 text-sm font-black text-zinc-900 disabled:opacity-50 dark:bg-zinc-800 dark:text-white">Utiliser ma position actuelle</button>
      <button type="button" onClick={startManual} className="mt-2 w-full rounded-2xl border border-zinc-200 py-3.5 text-sm font-black dark:border-zinc-800">Placer manuellement</button>
      {geoProblem && <div role="alert" className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/30"><b>{CHECKIN_GEO_MESSAGES[geoProblem].title}</b><p className="mt-1 text-zinc-600 dark:text-zinc-300">{CHECKIN_GEO_MESSAGES[geoProblem].hint}</p><button type="button" onClick={() => void startGps()} className="mt-2 font-black underline">Réessayer la position actuelle</button></div>}
      <p className="mt-3 text-[11px] text-zinc-400">Permission refusée ? La carte et les check-ins restent consultables. Réactive l’autorisation dans ton navigateur ou place le point manuellement.</p>
     </>}
     {composer==='preview' && <>
      <div className="mt-4 flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-zinc-100 text-xs font-black dark:bg-zinc-900">{currentUser.avatar ? <img src={currentUser.avatar} alt="" className="h-full w-full object-cover" /> : initials(currentUser.name)}</span><span className="min-w-0"><span className="block truncate text-sm font-black">{currentUser.name}</span><span className="block truncate text-xs text-zinc-500">@{currentUser.username} · point fixe</span></span></div>
      {manualPick && !draftPoint && <p className="mt-3 rounded-2xl bg-zinc-100 p-3 text-xs font-bold dark:bg-zinc-900">Touche la carte pour poser ton point, puis reviens ici.</p>}
      {draftPoint && <p className="mt-3 text-xs text-zinc-500">Point fixé : {draftPoint.lat.toFixed(4)}, {draftPoint.lon.toFixed(4)} · aucun déplacement ultérieur.</p>}
      {draftPoint && <ShareLinkCreatePanel point={{lat:draftPoint.lat,lon:draftPoint.lon}} />}
      {geoProblem && <div role="alert" className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/30"><b>{CHECKIN_GEO_MESSAGES[geoProblem].title}</b><p className="mt-1">{CHECKIN_GEO_MESSAGES[geoProblem].hint}</p><button type="button" onClick={() => void startGps()} className="mt-2 font-black underline">Réessayer</button></div>}
      <label htmlFor="checkin-note" className="mt-4 block text-xs font-black">Ton mot (facultatif)</label>
      <textarea id="checkin-note" maxLength={60} rows={2} value={draftNote} onChange={(e) => setDraftNote(e.target.value)} placeholder="Un mot pour ta présence…" className="mt-2 w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm outline-none dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="mt-1 flex justify-between text-[11px] text-zinc-400"><span>Visible selon l’audience choisie</span><span>{draftNote.length}/60</span></div>
      <p className="mt-4 text-xs font-black">Audience</p>
      <div className="mt-2 space-y-2" role="radiogroup" aria-label="Audience du check-in">
       {(['none','close_friends','mutual_friends'] as const).map((v) => <button key={v} type="button" role="radio" aria-checked={draftVisibility===v} onClick={() => setDraftVisibility(v)} className={`w-full rounded-2xl border p-3 text-left ${draftVisibility===v?'border-zinc-950 bg-zinc-50 dark:border-white dark:bg-zinc-900':'border-zinc-200 dark:border-zinc-800'}`}><b className="text-sm">{CHECKIN_VISIBILITY_LABELS[v]}</b><p className="mt-0.5 text-xs text-zinc-500">{v==='none'?'Personne ne te voit, hors toi-même.':v==='close_friends'?'Seuls tes amis proches cochés.':'Tes amis mutuels uniquement.'}</p></button>)}
      </div>
      {draftVisibility==='close_friends' && <p className="mt-2 text-xs text-zinc-500">La liste des amis proches se choisit dans le panneau « Position & confidentialité ».</p>}
      <button type="button" disabled={busy.checkin||!draftPoint||Boolean(geoProblem)} onClick={() => void publish()} className="mt-4 w-full rounded-2xl bg-zinc-950 py-3.5 text-sm font-black text-white disabled:opacity-50 dark:bg-white dark:text-black">{busy.checkin?'Publication…':editing.current?'Modifier la présence':'Publier'}</button>
      {errors.checkin && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{errors.checkin}</p>}
      <p className="mt-2 text-[11px] text-zinc-400">Rien n’est envoyé tant que tu ne confirmes pas. Le point expire 24 h après publication.</p>
     </>}
    </Dialog>}</AnimatePresence>

   {hoverCapable&&bubble&&bubble.checkin.userId!==currentUser.id&&<MapPersonBubble checkin={bubble.checkin} isFriend={friendIds.has(bubble.checkin.userId)} x={bubble.x} y={bubble.y} placement={bubble.placement} onOpen={()=>{closeBubble();openProfile(bubble.checkin.userId)}} onClose={closeBubble} onEnter={cancelBubbleClose} onLeave={scheduleBubbleClose} />}
   </div>
  );
};
