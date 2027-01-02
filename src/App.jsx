import React, { useEffect, useMemo, useState } from 'react';
import {
  Heart, LayoutDashboard, CheckSquare, Wallet, Users, Store,
  Gift, CalendarDays, Settings, Lock, Plus, Search,
  ChevronRight, Menu, X, Bell, ArrowUpRight, Clock3, Check, CircleDollarSign,
  Flower2, Sparkles, Trash2, Pencil, Upload, ExternalLink, LogOut, Loader2, Phone, MessageCircle, ClipboardList, Landmark, Camera, Shapes, FileCheck2, Utensils, HeartHandshake, MoreVertical, CheckCircle2
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { isConfigured, supabase } from './supabase';

const nav = [
  ['Overview', LayoutDashboard], ['Checklist', CheckSquare], ['Budget', Wallet],
  ['Guests', Users], ['Vendors', Store], ['Hantaran', Gift],
  ['Timeline', CalendarDays], ['Gift wishlist', Heart], ['Settings', Settings]
];

const configs = {
  Checklist: { table:'tasks', singular:'task', fields:[
    ['title','Task','text',true],['category','Category','checklist-category'],
    ['assigned_to','Do by','select',['Ainur','Afiq','Both']],['due_date','Due date','date'],['notes','Remark','textarea']
  ], title:'title', subtitle:r=>`${r.category||'Uncategorised'} · ${r.assigned_to||'Unassigned'}`, status:'status' },
  Budget: { table:'expenses', singular:'expense', fields:[
    ['name','Expense name','text',true],['category','Category','budget-category'],['vendor','Vendor','text'],
    ['actual_amount','Actual cost (RM)','number'],['deposit_paid','Deposit paid (RM)','number'],['payment_due','Payment due','date'],['notes','Notes','textarea']
  ], title:'name', subtitle:r=>`${r.category||'Other'} · ${r.vendor||'No vendor'}` },
  Guests: { table:'guests', singular:'guest list entry', fields:[
    ['name','Guest / Group name','text',true],['category','Guest category','guest-category'],['estimated_pax','Estimated number of guests','number',true]
  ], title:'name', subtitle:r=>`${r.category||'Uncategorised'} · ${Math.max(0,Number(r.estimated_pax||0))} estimated guests` },
  Vendors: { table:'vendors', singular:'vendor', fields:[
    ['name','Vendor / company','text',true],['category','Vendor category','vendor-category'],['image_url','Vendor image','image'],
    ['agreed_price','Agreed price (RM)','number'],['phone','Phone number (Call & WhatsApp)','text'],['website','Website / Social Media Link','url'],['notes','Remark','textarea']
  ], title:'name', subtitle:r=>`${r.category||'Other'} · ${r.phone||'No contact'}` },
  Hantaran: { table:'hantaran_items', singular:'hantaran item', fields:[
    ['name','Nama','text',true],['amount','Amount (RM)','number'],['side','Side','select',['Pihak Lelaki','Pihak Perempuan']],['product_url','Link','url']
  ], title:'name', subtitle:r=>`${r.side||''} · ${money(r.amount??(Number(r.quantity||1)*Number(r.unit_price||0)))}` },
  Timeline: { table:'timeline_events', singular:'event', fields:[
    ['title','Event','text',true],['phase','Phase','select',['Pre-Wedding','Wedding Day','Post-Wedding','Milestones & Important Dates']],['event_date','Date','date'],['start_time','Time','time'],
    ['person_in_charge','Person in charge','select',['Ainur','Afiq','Both','Others']],['description','Description','textarea']
  ], title:'title', subtitle:r=>`${r.phase||'Pre-Wedding'} · ${r.event_date||'Date not set'}` },
  'Gift wishlist': { table:'gifts', singular:'gift', fields:[
    ['name','Gift name','text',true],['image_url','Image','image'],['price','Estimated price (RM)','number'],['product_url','Product link','url'],['notes','Notes','textarea']
  ], title:'name', subtitle:r=>r.price!==undefined&&r.price!==''?money(r.price):'Gift idea' }
};

const money = n => new Intl.NumberFormat('en-MY',{style:'currency',currency:'MYR',maximumFractionDigits:2}).format(Number(n||0));
const today = new Date();
const dateLabel = d => d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-MY',{day:'numeric',month:'short',year:'numeric'}) : 'Date not set';

function App(){
  const [authenticated,setAuthenticated] = useState(()=>sessionStorage.getItem('twj_access')==='yes' && (!isConfigured || Boolean(sessionStorage.getItem('twj_token'))));
  const [password,setPassword] = useState('');
  const [authError,setAuthError] = useState('');
  const [page,setPage] = useState('Overview');
  const [records,setRecords] = useState(()=>{try{return JSON.parse(localStorage.getItem('twj_demo_records')||'{}')}catch{return {}}});
  const [wedding,setWedding] = useState(()=>{try{return {title:'The Wedding of Ainur & Afiq',bride_name:'Ainur',groom_name:'Afiq',wedding_date:'',venue:'',budget:0,theme:'Balairung Kasih',...JSON.parse(localStorage.getItem('twj_demo_wedding')||'{}')}}catch{return {title:'The Wedding of Ainur & Afiq',bride_name:'Ainur',groom_name:'Afiq',wedding_date:'',venue:'',budget:0,theme:'Balairung Kasih'}}});
  const [bannerImage,setBannerImage] = useState(()=>localStorage.getItem('twj_banner_image')||'');
  const [bannerZoom,setBannerZoom] = useState(()=>Number(localStorage.getItem('twj_banner_zoom')||100));
  const [bannerX,setBannerX] = useState(()=>Number(localStorage.getItem('twj_banner_x')||50));
  const [bannerY,setBannerY] = useState(()=>Number(localStorage.getItem('twj_banner_y')||50));

  const [editing,setEditing] = useState(null);
  const [form,setForm] = useState({});
  const [query,setQuery] = useState('');
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [pendingVendorRemoval,setPendingVendorRemoval] = useState(null);
  const [pendingVendorDelete,setPendingVendorDelete] = useState(null);
  const [mobileNav,setMobileNav] = useState(false);
  const [demo,setDemo] = useState(!isConfigured);
  const [hantaranSide,setHantaranSide] = useState('All');
  const [customCategories,setCustomCategories] = useState(()=>{try{return JSON.parse(localStorage.getItem('twj_hantaran_categories')||'[]')}catch{return []}});
  const [checklistCategories,setChecklistCategories] = useState(()=>{try{return JSON.parse(localStorage.getItem('twj_checklist_categories')||'[]')}catch{return []}});
  const [vendorCategories,setVendorCategories] = useState(()=>{try{return JSON.parse(localStorage.getItem('twj_vendor_categories')||'[]')}catch{return []}});
  const [guestCategories,setGuestCategories] = useState(()=>{try{return JSON.parse(localStorage.getItem('twj_guest_categories')||'[]')}catch{return []}});

  // Use the shared Supabase workspace whenever the production environment is configured.
  // Local preview mode is only available when Supabase is not configured.

  useEffect(()=>{ if(authenticated && isConfigured && !demo) loadAll(); },[authenticated,demo]);
  useEffect(()=>{ if(authenticated && isConfigured && !demo){const timer=setInterval(()=>loadAll(),25000);return ()=>clearInterval(timer);} },[authenticated,demo]);
  useEffect(()=>{ if(demo){localStorage.setItem('twj_demo_records',JSON.stringify(records));localStorage.setItem('twj_demo_wedding',JSON.stringify(wedding));} },[records,wedding,demo]);
  useEffect(()=>{localStorage.setItem('twj_hantaran_categories',JSON.stringify(customCategories));},[customCategories]);
  useEffect(()=>{localStorage.setItem('twj_checklist_categories',JSON.stringify(checklistCategories));},[checklistCategories]);
  useEffect(()=>{localStorage.setItem('twj_vendor_categories',JSON.stringify(vendorCategories));},[vendorCategories]);
  useEffect(()=>{localStorage.setItem('twj_guest_categories',JSON.stringify(guestCategories));},[guestCategories]);

  useEffect(()=>{
    if(!demo) return;
    if(localStorage.getItem('twj_starter_pack_v1')) return;
    const starterTasks=[
      ['Planning & Admin','Decide wedding concept and overall theme'],['Planning & Admin','Confirm akad nikah and reception dates'],['Planning & Admin','Set overall wedding budget'],['Planning & Admin','Agree how costs will be divided'],['Planning & Admin','Create vendor shortlist'],['Planning & Admin','Save quotations, receipts and contracts'],['Planning & Admin','Prepare a wedding-day contact list'],
      ['Venue & Setup','Shortlist and visit venues'],['Venue & Setup','Confirm venue booking and deposit'],['Venue & Setup','Check parking, toilets and prayer space'],['Venue & Setup','Confirm seating and floor plan'],['Venue & Setup','Plan signage and welcome table'],['Venue & Setup','Confirm setup and teardown times'],
      ['Documents & Nikah','Register and attend pre-marriage course'],['Documents & Nikah','Arrange HIV screening'],['Documents & Nikah','Check required nikah documents'],['Documents & Nikah','Prepare copies of identification cards'],['Documents & Nikah','Confirm wali and witness details'],['Documents & Nikah','Submit nikah application'],['Documents & Nikah','Check application approval'],['Documents & Nikah','Confirm akad details with officiant'],
      ['Attire & Beauty','Survey and book akad outfit'],['Attire & Beauty','Survey and book reception outfit'],['Attire & Beauty','Attend first outfit fitting'],['Attire & Beauty','Arrange outfit alterations'],['Attire & Beauty','Attend final outfit fitting'],['Attire & Beauty','Prepare tudung, inner and accessories'],['Attire & Beauty','Buy wedding shoes and comfortable slippers'],['Attire & Beauty','Buy socks'],['Attire & Beauty','Book makeup artist'],['Attire & Beauty','Arrange makeup trial'],['Attire & Beauty','Prepare skincare and personal grooming items'],
      ['Food & Catering','Shortlist caterers'],['Food & Catering','Attend food tasting'],['Food & Catering','Confirm menu and dietary requirements'],['Food & Catering','Confirm final pax with caterer'],['Food & Catering','Confirm serving and vendor meal arrangements'],
      ['Guests & Invitations','Finalise guest groups and estimated pax'],['Guests & Invitations','Prepare invitation wording'],['Guests & Invitations','Design digital invitation'],['Guests & Invitations','Proofread names, dates and venue details'],['Guests & Invitations','Blast digital invitations'],['Guests & Invitations','Send invitations to family elders'],['Guests & Invitations','Follow up with invited guests'],['Guests & Invitations','Update estimated attendance'],
      ['Hantaran & Gifts','Finalise hantaran list for both sides'],['Hantaran & Gifts','Buy hantaran items'],['Hantaran & Gifts','Buy trays and decoration supplies'],['Hantaran & Gifts','Prepare and decorate hantaran trays'],['Hantaran & Gifts','Wrap and label hantaran items'],['Hantaran & Gifts','Check all hantaran items are complete'],
      ['Photography & Media','Shortlist photographer and videographer'],['Photography & Media','Confirm photography package'],['Photography & Media','Prepare must-have photo list'],['Photography & Media','Share schedule and locations with photographer'],
      ['Ceremony & Reception','Confirm akad ceremony flow'],['Ceremony & Reception','Confirm reception programme and emcee script'],['Ceremony & Reception','Brief family members and assigned PICs'],['Ceremony & Reception','Prepare rings, mas kahwin and documents'],['Ceremony & Reception','Confirm transport and parking arrangements'],['Ceremony & Reception','Pack wedding-day outfits and accessories'],['Ceremony & Reception','Buy Panadol and basic medication'],['Ceremony & Reception','Prepare plasters and safety pins'],['Ceremony & Reception','Pack tissues and wet wipes'],['Ceremony & Reception','Pack minyak angin'],['Ceremony & Reception','Prepare mini sewing kit'],['Ceremony & Reception','Pack deodorant and lip balm'],['Ceremony & Reception','Charge power bank and phone'],['Ceremony & Reception','Pack charger and extension plug'],['Ceremony & Reception','Prepare drinking water and snacks'],['Ceremony & Reception','Do final venue and item check']
    ];
    const starterEvents=[
      ['Start wedding planning','Pre-Wedding','Planning & Admin'],['Set wedding budget','Pre-Wedding','Planning & Admin'],['Choose wedding theme and colour palette','Pre-Wedding','Planning & Admin'],['Book akad venue','Pre-Wedding','Venue & Setup'],['Book reception venue','Pre-Wedding','Venue & Setup'],['Complete marriage course','Pre-Wedding','Documents & Nikah'],['Complete HIV screening','Pre-Wedding','Documents & Nikah'],['Submit nikah application','Pre-Wedding','Documents & Nikah'],['Confirm wedding outfits','Pre-Wedding','Attire & Beauty'],['Confirm makeup artist','Pre-Wedding','Attire & Beauty'],['Confirm caterer and menu','Pre-Wedding','Food & Catering'],['Send digital invitations','Pre-Wedding','Guests & Invitations'],['Finalise guest estimate','Pre-Wedding','Guests & Invitations'],['Prepare hantaran','Pre-Wedding','Hantaran & Gifts'],['Final vendor confirmations','Pre-Wedding','Milestones & Important Dates'],['Final wedding-week checklist','Pre-Wedding','Milestones & Important Dates'],['Akad nikah','Wedding Day','Akad Nikah'],['Wedding reception','Wedding Day','Reception'],['Return rented items','Post-Wedding','Post-Wedding'],['Settle remaining vendor payments','Post-Wedding','Post-Wedding'],['Collect wedding photos and video','Post-Wedding','Post-Wedding'],['Send thank-you messages','Post-Wedding','Post-Wedding'],['Update important anniversary dates','Milestones & Important Dates','Milestones']
    ];
    setRecords(prev=>{const existing=prev.tasks||[];const seen=new Set(existing.map(x=>`${String(x.title||'').trim().toLowerCase()}|${String(x.category||'').trim().toLowerCase()}`));const additions=starterTasks.filter(([cat,title])=>!seen.has(`${title.toLowerCase()}|${cat.toLowerCase()}`)).map(([category,title])=>({id:crypto.randomUUID(),title,category,assigned_to:'Both',status:'Not Started',due_date:'',notes:'',created_at:new Date().toISOString()}));const ev=prev.timeline_events||[];const eventSeen=new Set(ev.map(x=>String(x.title||'').trim().toLowerCase()));const eventAdds=starterEvents.filter(x=>!eventSeen.has(x[0].toLowerCase())).map(([title,phase,category])=>({id:crypto.randomUUID(),title,phase,category,event_date:'',start_time:'',end_time:'',location:'',person_in_charge:'Both',status:'Planned',description:'',notes:'',created_at:new Date().toISOString()}));return {...prev,tasks:[...existing,...additions],timeline_events:[...ev,...eventAdds]};});
    localStorage.setItem('twj_starter_pack_v1','yes');
  },[demo]);

  // Rich, realistic-looking sample content for the design review. All entries are
  // clearly marked as preview data and stored only in this browser's demo state.
  useEffect(()=>{
    if(!demo) return;
    if(localStorage.getItem('twj_realistic_preview_v1')) return;
    const id=(prefix,n)=>`${prefix}-demo-${n}`;
    const demoGuests=[
      ['Ayah & Mak Groom','Family Belah Ayah Groom',2],['Pak Long sekeluarga','Family Belah Ayah Groom',5],['Mak Long sekeluarga','Family Belah Ayah Groom',4],['Tok & Wan','Family Belah Ayah Groom',2],
      ['Ayah & Mak Bride','Family Belah Ibu Bride',2],['Pak Ngah sekeluarga','Family Belah Ibu Bride',6],['Mak Su sekeluarga','Family Belah Ibu Bride',5],['Sepupu-sepupu','Family Belah Ibu Bride',8],
      ['Keluarga Afiq','Family Belah Ibu Groom',7],['Keluarga sebelah ayah Afiq','Family Belah Ayah Groom',6],
      ['Kawan universiti Ainur','Friends Bride',12],['Kawan kerja Ainur','Colleagues Bride',8],['Kawan Afiq','Friends Groom',10],['Rakan sekerja Afiq','Colleagues Groom',7],
      ['Jiran & kenalan keluarga','Others',10],['VIP / jemputan khas','Others',4]
    ].map(([name,category,estimated_pax],i)=>({id:id('guest',i+1),name,category,estimated_pax,created_at:new Date().toISOString()}));
    const demoVendors=[
      ['Seri Anggun Bridal','Attire & Bridal',1850,'0123456701','Akad and reception outfits, fitting completed.'],
      ['Mawar Makeup Studio','Makeup Artist',950,'0123456702','Makeup trial completed. Final look confirmed.'],
      ['Laman Seri Events','Venue & Decor',6800,'0123456703','Hall booking confirmed. Deposit paid.'],
      ['Dapur Bonda Catering','Catering',12500,'0123456704','Menu tasting completed. Estimated 500 pax.'],
      ['Lensa Kita Photography','Photography & Videography',2800,'0123456705','Package booked. Shot list shared.'],
      ['Manis Beradab Pelamin','Decor & Pelamin',3200,'0123456706','Theme: ivory, burgundy and antique gold.'],
      ['KadKita Studio','Invitation & Printing',380,'0123456707','Digital invitation approved; welcome signage pending.'],
      ['Hantaran by Nura','Hantaran',650,'0123456708','Tray styling and delivery arranged.'],
      ['Seri Wangi Doorgift','Door Gifts',1250,'0123456709','Sample approved. Production in progress.'],
      ['Afiq Transport','Transport',450,'0123456710','Family transport schedule drafted.']
    ].map(([name,category,agreed_price,phone,notes],i)=>({id:id('vendor',i+1),name,category,agreed_price,phone,website:'',notes,expense_id:null,created_at:new Date().toISOString()}));
    const demoExpenses=[
      ['Venue booking deposit','Venue & Decor','Laman Seri Events',6800,2000],['Catering booking deposit','Catering','Dapur Bonda Catering',12500,2500],['Photographer deposit','Photography & Videography','Lensa Kita Photography',2800,800],['Bridal package','Attire & Bridal','Seri Anggun Bridal',1850,500],['Makeup artist','Makeup Artist','Mawar Makeup Studio',950,300],['Pelamin deposit','Decor & Pelamin','Manis Beradab Pelamin',3200,1000],['Digital invitation & signage','Invitation & Printing','KadKita Studio',380,380],['Hantaran trays','Hantaran','Hantaran by Nura',650,250],['Doorgift sample','Door Gifts','Seri Wangi Doorgift',1250,250],['Family transport','Transport','Afiq Transport',450,0]
    ].map(([name,category,vendor,actual_amount,deposit_paid],i)=>({id:id('expense',i+1),name,category,vendor,actual_amount,deposit_paid,payment_due:'2027-02-15',notes:'DEMO PREVIEW · Sample planning record',created_at:new Date().toISOString()}));
    const demoTimeline=[
      ['Book reception venue','Pre-Wedding','Venue & Setup','2026-11-15','Completed'],['Complete marriage course','Pre-Wedding','Documents & Nikah','2026-12-05','Completed'],['Confirm bridal package','Pre-Wedding','Attire & Beauty','2026-12-12','Completed'],['Book photographer','Pre-Wedding','Photography & Media','2026-12-18','Completed'],['Send digital invitations','Pre-Wedding','Guests & Invitations','2027-01-10','Completed'],['Finalise guest estimate','Pre-Wedding','Guests & Invitations','2027-01-20','Ongoing'],['Final outfit fitting','Pre-Wedding','Attire & Beauty','2027-02-06','Planned'],['Final caterer headcount','Pre-Wedding','Food & Catering','2027-02-12','Planned'],['Akad nikah','Wedding Day','Akad Nikah','2027-03-20','Planned'],['Wedding reception','Wedding Day','Reception','2027-03-21','Planned'],['Collect wedding photos and video','Post-Wedding','Post-Wedding','2027-04-25','Planned']
    ].map(([title,phase,category,event_date,status],i)=>({id:id('event',i+1),title,phase,category,event_date,start_time:i===8?'09:00':i===9?'12:00':'10:00',end_time:'',location:'Laman Seri Events',person_in_charge:'Both',status,description:'DEMO PREVIEW · Sample wedding plan',created_at:new Date().toISOString()}));
    const demoHantaran=[['Sejadah premium',180,'Pihak Lelaki'],['Al-Quran & rehal',160,'Pihak Lelaki'],['Perfume',350,'Pihak Lelaki'],['Jam tangan',850,'Pihak Lelaki'],[' kasut / aksesori',220,'Pihak Perempuan'],['Telekung',190,'Pihak Perempuan'],['Dulang manisan',120,'Pihak Perempuan'],['Skincare set',280,'Pihak Perempuan']].map(([name,amount,side],i)=>({id:id('hantaran',i+1),name,amount,side,product_url:'',created_at:new Date().toISOString()}));
    const demoGifts=[['Air fryer',299],['Dinner set',180],['Bedding set',220],['Voucher home appliance',300],['Prayer mat set',120]].map(([name,price],i)=>({id:id('gift',i+1),name,price,notes:'DEMO PREVIEW · Gift wishlist idea',product_url:'',created_at:new Date().toISOString()}));
    setRecords(prev=>{
      const existingTasks=prev.tasks||[];
      const taskUpdates={
        'Decide wedding concept and overall theme':['Completed','2026-10-20'],
        'Confirm akad nikah and reception dates':['Completed','2026-11-01'],
        'Set overall wedding budget':['Completed','2026-11-03'],
        'Create vendor shortlist':['Completed','2026-11-08'],
        'Confirm venue booking and deposit':['Completed','2026-11-15'],
        'Book makeup artist':['Completed','2026-12-12'],
        'Confirm photography package':['Completed','2026-12-18'],
        'Design digital invitation':['Completed','2026-12-28'],
        'Prepare invitation wording':['Completed','2026-12-26'],
        'Finalise guest groups and estimated pax':['Completed','2027-01-05'],
        'Attend first outfit fitting':['Completed','2026-12-20'],
        'Attend food tasting':['Completed','2026-12-22'],
        'Confirm venue booking and deposit':['Completed','2026-11-15'],
        'Check parking, toilets and prayer space':['Completed','2026-11-18'],
        'Prepare invitation wording':['Completed','2026-12-26'],
        'Finalise guest groups and estimated pax':['Completed','2027-01-05'],
        'Confirm final pax with caterer':['Not Started','2027-02-12'],
        'Attend final outfit fitting':['Not Started','2027-02-06'],
        'Prepare a wedding-day contact list':['Not Started','2027-03-10'],
        'Confirm akad ceremony flow':['Not Started','2027-03-12'],
        'Confirm reception programme and emcee script':['Not Started','2027-03-13'],
        'Prepare rings, mas kahwin and documents':['Not Started','2027-03-16'],
        'Pack wedding-day outfits and accessories':['Not Started','2027-03-18']
      };
      const tasks=existingTasks.map(t=>taskUpdates[t.title]?{...t,status:taskUpdates[t.title][0],due_date:taskUpdates[t.title][1],notes:t.notes||'DEMO PREVIEW · Sample completed task'}:t);
      const addMissing=(current,seed)=>{const keys=new Set(current.map(x=>String(x.name||x.title||'').toLowerCase()));return [...current,...seed.filter(x=>!keys.has(String(x.name||x.title||'').toLowerCase()))]};
      const expenses=addMissing(prev.expenses||[],demoExpenses).map(e=>{const match=demoVendors.find(v=>v.name===e.vendor);return match?{...e,vendor_id:match.id}:e;});
      const vendors=addMissing(prev.vendors||[],demoVendors).map(v=>{const match=expenses.find(e=>e.vendor===v.name);return match?{...v,expense_id:match.id}:v;});
      return {...prev,tasks,guests:addMissing(prev.guests||[],demoGuests),vendors,expenses,timeline_events:addMissing(prev.timeline_events||[],demoTimeline),hantaran_items:addMissing(prev.hantaran_items||[],demoHantaran),gifts:addMissing(prev.gifts||[],demoGifts)};
    });
    localStorage.setItem('twj_realistic_preview_v1','yes');
  },[demo]);

  async function loadAll(){
    const tables=Object.values(configs).map(c=>c.table);
    const token=sessionStorage.getItem('twj_token');
    const results=await Promise.all(tables.map(table=>supabase.functions.invoke('wedding-data',{body:{token,action:'list',table}})));
    const failed=results.find(r=>r.error||r.data?.error);
    if(failed){setNotice(failed.data?.error||failed.error?.message||'Unable to load wedding data.');return;}
    const next={}; results.forEach((r,i)=>{next[tables[i]]=r.data?.data||[];});
    const w=await supabase.functions.invoke('wedding-data',{body:{token,action:'get-settings'}});
    if(w.data?.data) setWedding(w.data.data);
    setRecords(next);
  }
  async function login(e){
    e.preventDefault(); setAuthError('');
    if(!isConfigured){ if(password.trim()){setAuthenticated(true);setDemo(true);sessionStorage.setItem('twj_access','yes');}else setAuthError('Enter any text to preview the interface. Preview access is not secure.'); return; }
    setBusy(true);
    const {data,error}=await supabase.functions.invoke('wedding-access',{body:{password}});
    setBusy(false);
    if(error||!data?.token){setAuthError('Unable to verify access. Check your password and try again.');return;}
    sessionStorage.setItem('twj_access','yes'); sessionStorage.setItem('twj_token',data.token); setDemo(false); setAuthenticated(true);
  }
  function logout(){sessionStorage.removeItem('twj_access');sessionStorage.removeItem('twj_token');setAuthenticated(false);setPassword('');}
  function openAdd(){setEditing('new');setForm({});}
  function openEdit(row){setEditing(row.id);setForm({...row});}
  async function saveRecord(e){
    e.preventDefault(); const c=configs[page]; if(!c)return;
    const payload={...form}; delete payload.id; delete payload.created_at; delete payload.updated_at;
    if(demo){
      const list=records[c.table]||[];
      const item={...payload,id:editing==='new'?crypto.randomUUID():editing,created_at:new Date().toISOString()};
      setRecords(p=>({...p,[c.table]:editing==='new'?[item,...list]:list.map(x=>x.id===editing?item:x)}));
    } else {
      setBusy(true);
      const result=await supabase.functions.invoke('wedding-data',{body:{token:sessionStorage.getItem('twj_token'),action:editing==='new'?'insert':'update',table:c.table,id:editing==='new'?undefined:editing,payload}});
      setBusy(false); if(result.error||result.data?.error){setNotice(result.data?.error||result.error?.message||'Unable to save.');return;}
      await loadAll();
    }
    setEditing(null);setForm({});setNotice(`${c.singular[0].toUpperCase()+c.singular.slice(1)} saved.`);setTimeout(()=>setNotice(''),2800);
  }
  async function removeRecord(id){
    if(!confirm('Delete this record? This cannot be undone.'))return;
    const c=configs[page];
    if(demo)setRecords(p=>({...p,[c.table]:(p[c.table]||[]).filter(x=>x.id!==id)}));
    else {const result=await supabase.functions.invoke('wedding-data',{body:{token:sessionStorage.getItem('twj_token'),action:'delete',table:c.table,id}});if(result.error||result.data?.error){setNotice(result.data?.error||result.error?.message||'Unable to delete.');return;}await loadAll();}
  }
  async function confirmVendorDelete(){
    const vendor=pendingVendorDelete;
    if(!vendor)return;
    setBusy(true);
    if(demo){
      setRecords(p=>({...p,vendors:(p.vendors||[]).filter(x=>x.id!==vendor.id),expenses:(p.expenses||[]).map(x=>x.vendor_id===vendor.id?{...x,vendor_id:null}:x)}));
    } else {
      const token=sessionStorage.getItem('twj_token');
      const del=await supabase.functions.invoke('wedding-data',{body:{token,action:'delete',table:'vendors',id:vendor.id}});
      if(del.error||del.data?.error){setBusy(false);setNotice(del.data?.error||del.error?.message||'Unable to delete vendor.');return;}
      await loadAll();
    }
    setBusy(false);setPendingVendorDelete(null);setNotice('Vendor deleted from catalogue. Existing Budget expense was kept.');setTimeout(()=>setNotice(''),3000);
  }
  function handleBannerUpload(e){
    const file=e.target.files?.[0];if(!file)return;
    if(!file.type.startsWith('image/')){setNotice('Please choose an image file.');return;}
    const reader=new FileReader();
    reader.onload=()=>{
      const image=new Image();
      image.onload=()=>{
        const scale=Math.min(1,1600/image.width,1000/image.height);
        const canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL('image/jpeg',0.82);
        try{localStorage.setItem('twj_banner_image',data);setBannerImage(data);setNotice('Banner image updated on this device.');}
        catch{setNotice('Image is too large for browser storage. Please choose a smaller image.');}
      };
      image.onerror=()=>setNotice('Unable to read this image.');image.src=reader.result;
    };reader.readAsDataURL(file);
  }
  function resetBannerPosition(){setBannerZoom(100);setBannerX(50);setBannerY(50);localStorage.setItem('twj_banner_zoom','100');localStorage.setItem('twj_banner_x','50');localStorage.setItem('twj_banner_y','50');}
  async function saveSettings(e){
    e.preventDefault();
    if(demo){setNotice('Settings updated in this preview.');return;}
    const result=await supabase.functions.invoke('wedding-data',{body:{token:sessionStorage.getItem('twj_token'),action:'save-settings',payload:wedding}});
    if(result.error||result.data?.error)setNotice(result.data?.error||result.error?.message||'Unable to save details.');else{setWedding(result.data.data);setNotice('Wedding details saved.');}
  }
  async function toggleVendorExpense(vendor){
    if(vendor.expense_id){
      setPendingVendorRemoval(vendor);
      return;
    }
    const amount=Number(vendor.agreed_price||0);
    const expensePayload={name:vendor.name,category:vendor.category||'Other',vendor:vendor.name,actual_amount:amount,deposit_paid:0,notes:'',vendor_id:vendor.id};
    if(demo){
      const expenseId=crypto.randomUUID();
      setRecords(p=>({...p,expenses:[{...expensePayload,id:expenseId,created_at:new Date().toISOString()},...(p.expenses||[])],vendors:(p.vendors||[]).map(x=>x.id===vendor.id?{...x,expense_id:expenseId}:x)}));
    } else {
      const token=sessionStorage.getItem('twj_token');
      const ins=await supabase.functions.invoke('wedding-data',{body:{token,action:'insert',table:'expenses',payload:expensePayload}});
      const created=ins.data?.data;
      if(ins.error||ins.data?.error||!created?.id){setNotice(ins.data?.error||ins.error?.message||'Unable to add vendor expense.');return;}
      const upd=await supabase.functions.invoke('wedding-data',{body:{token,action:'update',table:'vendors',id:vendor.id,payload:{expense_id:created.id}}});
      if(upd.error||upd.data?.error){setNotice(upd.data?.error||upd.error?.message||'Expense added, but vendor link could not be saved.');return;}
      await loadAll();
    }
    setNotice('Vendor added to Budget expenses.');setTimeout(()=>setNotice(''),2500);
  }
  async function confirmVendorRemoval(){
    const vendor=pendingVendorRemoval;
    if(!vendor)return;
    setBusy(true);
    if(demo){
      setRecords(p=>({...p,expenses:(p.expenses||[]).filter(x=>x.id!==vendor.expense_id),vendors:(p.vendors||[]).map(x=>x.id===vendor.id?{...x,expense_id:null}:x)}));
    } else {
      const token=sessionStorage.getItem('twj_token');
      const del=await supabase.functions.invoke('wedding-data',{body:{token,action:'delete',table:'expenses',id:vendor.expense_id}});
      if(del.error||del.data?.error){setBusy(false);setNotice(del.data?.error||del.error?.message||'Unable to remove expense.');return;}
      const upd=await supabase.functions.invoke('wedding-data',{body:{token,action:'update',table:'vendors',id:vendor.id,payload:{expense_id:null}}});
      if(upd.error||upd.data?.error){setBusy(false);setNotice(upd.data?.error||upd.error?.message||'Unable to update vendor.');return;}
      await loadAll();
    }
    setBusy(false);setPendingVendorRemoval(null);setNotice('Vendor removed from Budget.');setTimeout(()=>setNotice(''),2500);
  }
    async function toggleTask(task){
    const nextStatus = task.status === 'Completed' ? 'Not Started' : 'Completed';
    if(demo){
      setRecords(p=>({...p,tasks:(p.tasks||[]).map(t=>t.id===task.id?{...t,status:nextStatus}:t)}));
      return;
    }
    const result = await supabase.functions.invoke('wedding-data',{body:{
      token:sessionStorage.getItem('twj_token'),action:'update',table:'tasks',id:task.id,
      payload:{status:nextStatus}
    }});
    if(result.error||result.data?.error){
      setNotice(result.data?.error||result.error?.message||'Unable to update task.');
      return;
    }
    await loadAll();
  }
  const all=(table)=>records[table]||[];
  const tasks=all('tasks'), guests=all('guests'), expenses=all('expenses'), payments=all('payments');
  const completed=tasks.filter(t=>t.status==='Completed').length;
  const progress=tasks.length?Math.round(completed/tasks.length*100):0;
  const actual=expenses.reduce((s,x)=>s+Number(x.actual_amount||0),0);
  const deposits=expenses.reduce((s,x)=>s+Number(x.deposit_paid||0),0);
  const balance=payments.length?payments.reduce((s,x)=>s+Math.max(0,Number(x.total_amount||0)-Number(x.amount_paid||0)),0):expenses.reduce((s,x)=>s+Math.max(0,Number(x.actual_amount||0)-Number(x.deposit_paid||0)),0);
  const attending=guests.reduce((sum,g)=>sum+Math.max(0,Number(g.estimated_pax||0)),0);
  const pending=0;
  const days=wedding.wedding_date?Math.ceil((new Date(`${wedding.wedding_date}T00:00:00`)-today)/(1000*60*60*24)):null;
  const filtered=useMemo(()=>{const c=configs[page];if(!c)return[];return all(c.table).filter(r=>JSON.stringify(r).toLowerCase().includes(query.toLowerCase()));},[records,page,query]);
  const navTo=p=>{setPage(p);setQuery('');setEditing(null);setMobileNav(false);};

  if(!authenticated) return <div className="gate"><div className="gate-card"><div className="monogram">A <span>&</span> A</div><div className="eyebrow">A PRIVATE WEDDING JOURNAL</div><h1>Every little detail,<br/><i>one beautiful story.</i></h1><p className="gate-copy">A shared space for Ainur & Afiq to plan the day that becomes a lifetime.</p><form onSubmit={login}><label>Workspace password</label><div className="password-wrap"><Lock size={17}/><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" autoFocus/></div>{authError&&<p className="error">{authError}</p>}<button className="primary full" disabled={busy}>{busy?<Loader2 className="spin"/>:'Enter our journal'} <ChevronRight size={17}/></button></form><div className="gate-foot"><Heart size={13}/> MADE FOR TWO, KEPT FOREVER</div></div></div>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?'show':''}`}>
      <div className="brand"><div className="brand-mark">A<span>&</span>A</div><div><b>The Wedding Journal</b><small>AINUR & AFIQ</small></div><button className="icon-btn close-nav" onClick={()=>setMobileNav(false)}><X/></button></div>
      <div className="nav-caption">YOUR WEDDING SPACE</div>
      <nav>{nav.map(([name,Icon])=><button key={name} className={`nav-item ${page===name?'active':''}`} onClick={()=>navTo(name)}><Icon size={17}/><span>{name}</span>{page===name&&<span className="nav-dot"/>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="couple-note"><Heart size={15}/><span>Planning a lifetime<br/><b>one detail at a time.</b></span></div><button className="nav-item logout" onClick={logout}><LogOut size={17}/>Lock journal</button></div>
    </aside>
    {mobileNav&&<div className="scrim" onClick={()=>setMobileNav(false)}/>}
    <main className="main">
      <header className="topbar"><button className="icon-btn menu-btn" onClick={()=>setMobileNav(true)}><Menu/></button><div className="crumb">THE WEDDING JOURNAL <span>/</span> {page.toUpperCase()}</div><div className="top-actions"><span className="saved"><span/> {demo?'Preview mode':'Connected'}</span><button className="avatar" title="Ainur & Afiq">A<span>&</span>A</button></div></header>
      <div className="content">
        {notice&&<div className="toast">{notice}<button onClick={()=>setNotice('')}><X size={14}/></button></div>}
        {demo&&<div className="preview-banner"><Sparkles size={15}/> You're viewing a preview. Connect Supabase to enable secure shared cloud saving across devices.</div>}
        {page==='Overview'?<Dashboard wedding={wedding} bannerImage={bannerImage} bannerZoom={bannerZoom} bannerX={bannerX} bannerY={bannerY} days={days} progress={progress} tasks={tasks} checklistCategories={checklistCategories} expenses={expenses} payments={payments} actual={actual} deposits={deposits} balance={balance} guests={guests} attending={attending} pending={pending} onGo={navTo} onToggleTask={toggleTask} onToggleVendorExpense={toggleVendorExpense}/>:null}
        {configs[page]?<ModulePage page={page} config={configs[page]} rows={filtered} allChecklistRows={tasks} allBudgetRows={expenses} budgetLimit={Number(wedding.budget||0)} query={query} setQuery={setQuery} onAdd={openAdd} onEdit={openEdit} onDelete={removeRecord} hantaranSide={hantaranSide} setHantaranSide={setHantaranSide} onToggleTask={toggleTask} onToggleVendorExpense={toggleVendorExpense} onDeleteVendor={vendor=>setPendingVendorDelete(vendor)}/>:null}
        {page==='Settings'?<section><PageHeading kicker="THE DETAILS" title="Wedding settings" desc="The little details that make this celebration yours."/><form className="settings-card" onSubmit={saveSettings}><div className="form-grid">{[['title','Wedding title'],['bride_name',"Bride's name"],['groom_name',"Groom's name"],['wedding_date','Wedding date','date'],['akad_date','Akad nikah date','date'],['reception_date','Reception date','date'],['venue','Venue'],['venue_address','Venue address'],['theme','Wedding theme']].map(([k,l,t])=><label key={k}>{l}<input type={t||'text'} value={wedding[k]??''} onChange={e=>setWedding(p=>({...p,[k]:e.target.value}))}/></label>)}</div><div className="banner-image-settings">
          <div><span className="eyebrow">DASHBOARD BANNER</span><h3>Balairung Kasih background</h3><p>Upload a photo and adjust its zoom and position. The banner frame stays fixed. Image is saved in this browser only.</p></div>
          <label className="banner-upload-control">Choose background image<input type="file" accept="image/*" onChange={handleBannerUpload}/></label>
          {bannerImage&&<div className="banner-adjust-controls">
            <label>Zoom <strong>{bannerZoom}%</strong><input type="range" min="100" max="220" value={bannerZoom} onChange={e=>{const v=Number(e.target.value);setBannerZoom(v);localStorage.setItem('twj_banner_zoom',String(v));}}/></label>
            <label>Horizontal position <strong>{bannerX}%</strong><input type="range" min="0" max="100" value={bannerX} onChange={e=>{const v=Number(e.target.value);setBannerX(v);localStorage.setItem('twj_banner_x',String(v));}}/></label>
            <label>Vertical position <strong>{bannerY}%</strong><input type="range" min="0" max="100" value={bannerY} onChange={e=>{const v=Number(e.target.value);setBannerY(v);localStorage.setItem('twj_banner_y',String(v));}}/></label>
            <button type="button" className="secondary" onClick={resetBannerPosition}>Reset image position</button>
            <button type="button" className="secondary" onClick={()=>{localStorage.removeItem('twj_banner_image');setBannerImage('');setNotice('Banner background removed.');}}>Remove image</button>
            <div className="banner-settings-preview" style={{backgroundImage:`linear-gradient(rgba(56,44,40,.72),rgba(56,44,40,.78)),url("${bannerImage}")`,backgroundSize:`${bannerZoom}% auto`,backgroundPosition:`${bannerX}% ${bannerY}%`,backgroundRepeat:'no-repeat'}}><span>Live preview · Balairung Kasih</span></div>
          </div>}
        </div>
        <label className="wide-label">Additional notes<textarea value={wedding.notes||''} onChange={e=>setWedding(p=>({...p,notes:e.target.value}))}/></label><button className="primary">Save wedding details <Check size={16}/></button></form></section>:null}
      </div>
      <footer className="footer">MADE WITH CARE <Heart size={12}/> FOR AINUR & AFIQ <span>·</span> THE WEDDING JOURNAL</footer>
    </main>
    {pendingVendorRemoval&&<div className="modal-backdrop" onClick={()=>setPendingVendorRemoval(null)}><div className="confirm-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><span className="eyebrow">UPDATE YOUR EXPENSES</span><h2>Remove from Budget?</h2><p><b>{pendingVendorRemoval.name}</b> will stay in your Vendor Catalogue, but its linked expense will be removed from Budget.</p>{Number((records.expenses||[]).find(x=>x.id===pendingVendorRemoval.expense_id)?.deposit_paid||0)>0&&<p className="confirm-warning">A deposit has already been recorded for this vendor. Removing it will also remove that linked payment record.</p>}<div className="modal-actions"><button className="secondary" type="button" onClick={()=>setPendingVendorRemoval(null)}>Keep vendor</button><button className="primary" type="button" disabled={busy} onClick={confirmVendorRemoval}>{busy?'Removing…':'Remove expense'}</button></div></div></div>}
    {pendingVendorDelete&&<div className="modal-backdrop" onClick={()=>setPendingVendorDelete(null)}><div className="confirm-modal" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}><span className="eyebrow">VENDOR CATALOGUE</span><h2>Delete this vendor?</h2><p><b>{pendingVendorDelete.name}</b> will be permanently removed from your Vendor Catalogue.</p>{pendingVendorDelete.expense_id&&<p className="confirm-warning">Its linked expense will remain in Budget, including any deposit and balance details. You can still edit it there.</p>}<div className="modal-actions"><button className="secondary" type="button" onClick={()=>setPendingVendorDelete(null)}>Keep vendor</button><button className="primary danger-action" type="button" disabled={busy} onClick={confirmVendorDelete}>{busy?'Deleting…':'Delete vendor'}</button></div></div></div>}
    {editing!==null&&configs[page]&&<div className="modal-backdrop" onClick={()=>setEditing(null)}><form className="edit-modal" onSubmit={saveRecord} onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">{editing==='new'?'ADD TO YOUR JOURNAL':'UPDATE YOUR JOURNAL'}</span><h2>{editing==='new'?'Add '+configs[page].singular:'Edit '+configs[page].singular}</h2></div><button type="button" className="icon-btn" onClick={()=>setEditing(null)}><X/></button></div><div className="form-grid">{configs[page].fields.map(([key,label,type,extra])=><Field key={key} field={key} label={label} type={type} extra={extra} value={form[key]??''} onChange={v=>setForm(p=>({...p,[key]:v}))} customCategories={customCategories} onAddCategory={name=>setCustomCategories(p=>p.includes(name)?p:[...p,name])} checklistCategories={checklistCategories} onAddChecklistCategory={name=>setChecklistCategories(p=>p.includes(name)?p:[...p,name])} vendorCategories={vendorCategories} onAddVendorCategory={name=>setVendorCategories(p=>p.includes(name)?p:[...p,name])} guestCategories={guestCategories} onAddGuestCategory={name=>setGuestCategories(p=>p.includes(name)?p:[...p,name])}/>)}</div><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setEditing(null)}>Cancel</button><button className="primary" disabled={busy}>{busy?'Saving…':'Save '+configs[page].singular}</button></div></form></div>}
  </div>
}

function Field({field,label,type,extra,value,onChange,customCategories=[],onAddCategory=()=>{},checklistCategories=[],onAddChecklistCategory=()=>{},vendorCategories=[],onAddVendorCategory=()=>{},guestCategories=[],onAddGuestCategory=()=>{}}){
  if(type==='vendor-category'){const defaults=['Venue','Catering','Photography & Videography','Makeup & Hairdo','Attire','Pelamin & Decoration','Florist','Door Gifts','Emcee & Entertainment','PA System','Transport','Others'];const options=[...defaults,...vendorCategories.filter(x=>!defaults.includes(x))];return <ChecklistCategoryField label={label} value={value} onChange={onChange} options={options} onAdd={onAddVendorCategory}/>;}
  if(type==='guest-category'){const defaults=['Family Belah Ayah Bride','Family Belah Ibu Bride','Kawan Bride','Rakan Kerja Bride','Family Belah Ayah Groom','Family Belah Ibu Groom','Kawan Groom','Rakan Kerja Groom','Jiran & Kenalan','Others'];const options=[...defaults,...guestCategories.filter(x=>!defaults.includes(x))];return <ChecklistCategoryField label={label} value={value} onChange={onChange} options={options} onAdd={onAddGuestCategory}/>;}
  if(type==='checklist-category'){const defaults=['Planning & Admin','Venue & Setup','Attire & Beauty','Food & Catering','Guests & Invitations','Hantaran & Gifts','Photography & Media','Ceremony & Reception','Others'];const options=[...defaults,...checklistCategories.filter(x=>!defaults.includes(x))];return <ChecklistCategoryField label={label} value={value} onChange={onChange} options={options} onAdd={onAddChecklistCategory}/>;}
  if(type==='budget-category'){const defaults=['Venue','Catering','Attire & Beauty','Photography & Videography','Hantaran & Gifts','Decorations','Makeup & Hair','Transportation','Rings & Accessories','Others'];const options=[...defaults,...customCategories.filter(x=>!defaults.includes(x))];return <ChecklistCategoryField label={label} value={value} onChange={onChange} options={options} onAdd={onAddCategory}/>;}
  if(type==='category'){const defaults=['Accessories','Beauty & Skincare','Clothing & Attire','Desserts & Food','Electronics','Flowers','Personalised Gifts','Prayer Items','Shoes & Bags','Sweets','Others'];return <ChecklistCategoryField label={label} value={value} onChange={onChange} options={[...defaults,...customCategories.filter(x=>!defaults.includes(x))]} onAdd={onAddCategory}/>;}
  if(type==='image')return <ImageField label={label} value={value} onChange={onChange}/>;
  if(type==='textarea')return <label className="wide-field">{label}<textarea value={value} onChange={e=>onChange(e.target.value)} rows="3"/></label>;
  if(type==='select')return <label>{label}<select value={value} onChange={e=>onChange(e.target.value)}><option value="">Select…</option>{extra.map(x=><option key={x}>{x}</option>)}</select></label>;
  return <label>{label}<input type={type||'text'} required={Boolean(extra===true)} value={value} onChange={e=>onChange(type==='number'?(e.target.value===''?'':Number(e.target.value)):e.target.value)}/></label>;
}

function ImageField({label,value,onChange}){
  const [mode,setMode]=useState(value?.startsWith('data:image/')?'upload':'url');
  const [error,setError]=useState('');
  async function handleFile(file){
    if(!file)return;
    if(!file.type.startsWith('image/')){setError('Please choose an image file.');return;}
    setError('');
    try{
      const bitmap=await createImageBitmap(file);
      const max=1000,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
      const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
      onChange(canvas.toDataURL('image/jpeg',0.72));setMode('upload');
    }catch{
      const reader=new FileReader();reader.onload=()=>onChange(String(reader.result||''));reader.onerror=()=>setError('Unable to read this image. Try another file.');reader.readAsDataURL(file);
    }
  }
  return <div className="image-field wide-field"><span className="field-label">{label}</span><div className="image-source-tabs"><button type="button" className={mode==='upload'?'selected':''} onClick={()=>{setMode('upload');setError('')}}><Upload size={14}/> Insert image</button><button type="button" className={mode==='url'?'selected':''} onClick={()=>{setMode('url');setError('')}}><ExternalLink size={14}/> Paste image URL</button></div>{mode==='upload'?<label className="image-upload-box"><Upload size={20}/><b>Choose from your phone or device</b><small>JPG, PNG or WEBP. Image will be resized automatically.</small><input type="file" accept="image/*" onChange={e=>handleFile(e.target.files?.[0])}/></label>:<input aria-label="Vendor image URL" type="url" placeholder="Paste image link here (https://...)" value={value?.startsWith('data:image/')?'':value||''} onChange={e=>onChange(e.target.value)}/ >}{error&&<small className="image-field-error">{error}</small>}{value&&<div className="image-field-preview"><img src={value} alt="Vendor preview"/><div><b>Image preview</b><button type="button" className="secondary" onClick={()=>onChange('')}>Remove image</button></div></div>}</div>;
}

function ChecklistCategoryField({label,value,onChange,options,onAdd}){
  const [adding,setAdding]=useState(false);
  const [draft,setDraft]=useState('');
  const add=()=>{const name=draft.trim();if(!name)return;onAdd(name);onChange(name);setDraft('');setAdding(false);};
  return <label>{label}<div className="category-field"><select value={value} onChange={e=>onChange(e.target.value)}><option value="">Select category…</option>{options.map(x=><option key={x} value={x}>{x}</option>)}</select><button type="button" className="add-category" onClick={()=>setAdding(v=>!v)}>{adding?'Cancel':'+ Add category'}</button></div>{adding&&<div className="inline-category-add"><input aria-label="New checklist category" placeholder="Enter category name" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();add();}}}/><button type="button" className="primary" disabled={!draft.trim()} onClick={add}>Add</button></div>}</label>;
}

function PageHeading({kicker,title,desc,action}){return <div className="page-heading"><div><div className="eyebrow">{kicker}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>}
function dashboardDateTile(value){
  if(!value) return null;
  const date=new Date(`${value}T00:00:00`);
  if(Number.isNaN(date.getTime())) return null;
  return {month:date.toLocaleDateString('en-MY',{month:'short'}).toUpperCase(),day:date.getDate()};
}
function Dashboard({wedding,bannerImage='',bannerZoom=100,bannerX=50,bannerY=50,days,progress,tasks,checklistCategories=[],expenses,payments,actual,deposits,balance,guests,attending,pending,onGo,onToggleTask}){
  const nextTasks=tasks.filter(t=>t.status!=='Completed').sort((a,b)=>(a.due_date||'9999-12-31').localeCompare(b.due_date||'9999-12-31')).slice(0,3);
  const completed=tasks.filter(t=>t.status==='Completed').length;
  const remaining=Math.max(0,tasks.length-completed);
  const defaultCategories=['Planning & Admin','Venue & Setup','Attire & Beauty','Food & Catering','Guests & Invitations','Hantaran & Gifts','Photography & Media','Ceremony & Reception','Others'];
  const categories=[...new Set([...defaultCategories,...checklistCategories,...tasks.map(t=>t.category).filter(Boolean)])].filter(x=>x!=='Documents & Nikah').sort((a,b)=>a==='Others'?1:b==='Others'?-1:defaultCategories.indexOf(a)===-1?1:defaultCategories.indexOf(b)===-1?-1:defaultCategories.indexOf(a)-defaultCategories.indexOf(b));
  const icons={'Planning & Admin':ClipboardList,'Venue & Setup':Landmark,'Attire & Beauty':Flower2,'Food & Catering':Utensils,'Guests & Invitations':Users,'Hantaran & Gifts':Gift,'Photography & Media':Camera,'Ceremony & Reception':HeartHandshake,'Others':Shapes};
  const rows=categories.map((category,i)=>{const aliases=category==='Venue & Setup'?['Venue & Setup','Venue & Ceremony']:[category];const items=tasks.filter(t=>aliases.includes(t.category));return {category,done:items.filter(t=>t.status==='Completed').length,total:items.length,Icon:icons[category]||Shapes,color:i%2===0?'burgundy':'emerald'};});
  const weddingDate=wedding.wedding_date?new Date(`${wedding.wedding_date}T00:00:00`).toLocaleDateString('en-MY',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'Add your wedding date in Settings';
  const countdown=days===null?null:Math.max(0,days);
  const pct=tasks.length?Math.round(completed/tasks.length*100):0;
  const quick=[['Checklist',CheckSquare],['Budget',Wallet],['Guest List',Users],['Hantaran',Gift]];
  return <section id="wj-dashboard-v3" className="journal-dashboard dashboard-v2">
    <div className="welcome dashboard-welcome"><div><div className="eyebrow">THE WEDDING JOURNAL</div><h1>Dashboard</h1><p>Ainur & Afiq · Our wedding journey ♡</p></div><div className="welcome-flower"><Flower2 size={54}/></div></div>
    <div className={`wedding-banner dashboard-wedding-banner${bannerImage?' has-custom-background':''}`} style={bannerImage?{backgroundImage:`linear-gradient(rgba(56,44,40,.72),rgba(56,44,40,.78)),url("${bannerImage}")`,backgroundSize:`${bannerZoom}% auto`,backgroundPosition:`${bannerX}% ${bannerY}%`,backgroundRepeat:'no-repeat'}:undefined}><div className="dashboard-banner-top"><span className="eyebrow">✦ OUR WEDDING CELEBRATION ✦</span><Sparkles size={18}/></div><h2>{wedding.theme||'Balairung Kasih'}</h2><p>{weddingDate}</p><div className="dashboard-countdown-feature"><div><span className="eyebrow">WEDDING COUNTDOWN</span><div className="dashboard-countdown-number">{countdown===null?'—':countdown}<small>days to go</small></div><p>Until our akad nikah</p></div><div className="dashboard-countdown-units"><div><b>{countdown===null?'—':String(Math.floor(countdown/30)).padStart(2,'0')}</b><small>MONTHS</small></div><div><b>{countdown===null?'—':String(Math.floor((countdown%30)/7)).padStart(2,'0')}</b><small>WEEKS</small></div><div><b>{countdown===null?'—':String(countdown%7).padStart(2,'0')}</b><small>DAYS</small></div></div><div className="dashboard-countdown-emblem"><Heart size={27}/></div></div></div>
    <div className="dashboard-section dashboard-progress-section">
      <div className="dashboard-stats dashboard-stats-editorial">
        <div className="dashboard-stat stat-total">
          <div className="dashboard-stat-copy"><small>Total Tasks</small></div>
          <div className="dashboard-stat-number-row"><b>{tasks.length}</b><span className="dashboard-stat-icon"><CheckSquare size={22}/></span></div>
        </div>
        <div className="dashboard-stat stat-complete">
          <div className="dashboard-stat-copy"><small>Completed</small></div>
          <div className="dashboard-stat-number-row"><b>{completed}</b><span className="dashboard-stat-icon"><Check size={22}/></span></div>
        </div>
        <div className="dashboard-stat stat-todo">
          <div className="dashboard-todo-top">
            <div className="dashboard-todo-title"><Clock3 size={20}/><b>Tasks To Do</b></div>
            <strong className="dashboard-todo-count">{remaining}</strong>
          </div>
          <div className="dashboard-overall-track"><span style={{width:`${pct}%`}}/></div>
          <div className="dashboard-overall-labels"><small>{pct}% completed</small><small>{100-pct}% remaining</small></div>
        </div>
      </div>
    </div>
    <div className="dashboard-content-grid">
      <div className="panel dashboard-upcoming"><div className="panel-heading"><h3>Upcoming Tasks</h3><button className="subtle-link" onClick={()=>onGo('Checklist')}>View All <ArrowUpRight size={15}/></button></div>
        {nextTasks.length?nextTasks.map(t=>{const date=dashboardDateTile(t.due_date);return <div className="dashboard-task-row" key={t.id}><div className="dashboard-task-date-tile">{date?<><span>{date.month}</span><b>{date.day}</b></>:<><span>NO</span><b>DATE</b></>}</div><div className="dashboard-task-copy"><b>{t.title}</b><small>{t.category||'Uncategorised'}{t.assigned_to?` · ${t.assigned_to}`:''}</small></div><label className="task-check"><input type="checkbox" checked={t.status==='Completed'} onChange={()=>onToggleTask(t)} aria-label={`Mark ${t.title} complete`}/><span className="task-checkmark"><Check size={13}/></span></label></div>}):<EmptyMini text="Your next little steps will appear here."/>}
      </div>
      <div className="panel dashboard-checklist-progress"><div className="panel-heading"><h3>Checklist Progress</h3></div>
        {rows.map(item=><div className={`category-progress-row ${item.color}`} key={item.category}><div className="category-progress-heading"><span className="category-progress-icon"><item.Icon size={20}/></span><b>{item.category}</b><small>{item.done} / {item.total}</small></div><div className="category-progress-track"><span style={{width:`${item.total?item.done/item.total*100:0}%`}}/></div></div>)}
      </div>
    </div>
    <div className="panel dashboard-budget-snapshot"><div className="panel-heading"><h3>Budget Snapshot</h3><button className="subtle-link" onClick={()=>onGo('Budget')}>View Budget <ArrowUpRight size={15}/></button></div><div className="dashboard-budget-total"><span>ACTUAL SPENDING</span><b>{money(actual)}</b><Wallet size={25}/></div><div className="dashboard-budget-pair"><div><small>Paid So Far</small><b>{money(deposits)}</b></div><div><small>Outstanding</small><b>{money(balance)}</b></div></div></div>
  </section>
}
function eventTiming(row){
  if(!row.event_date)return null;
  const start=new Date(`${row.event_date}T${row.start_time||'00:00'}:00`);
  // A single entered time is used for the live marker; the event is treated as
  // ongoing for one hour after its scheduled start, without asking for an end time.
  const end=row.start_time?new Date(start.getTime()+60*60*1000):new Date(`${row.event_date}T23:59:59`);
  return {start,end};
}
function getTimelineState(row,now){
  if(String(row.status||'').toLowerCase()==='completed')return 'completed';
  if(!row.event_date)return 'unscheduled';
  const timing=eventTiming(row);if(!timing)return 'unscheduled';
  const dayStart=new Date(`${row.event_date}T00:00:00`),dayEnd=new Date(`${row.event_date}T23:59:59`);
  if(now>dayEnd)return 'completed';
  if(now<timing.start)return 'upcoming';
  if(now>=timing.start&&now<=timing.end)return 'ongoing';
  return 'completed';
}
function TimelinePlanner({rows,onEdit,onDelete}){
  const [view,setView]=useState('Timeline');
  const [filtersSelected,setFiltersSelected]=useState(['All']);
  const [now,setNow]=useState(()=>new Date());
  const phases=['Pre-Wedding','Wedding Day','Post-Wedding','Milestones & Important Dates'];
  useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),15000);return ()=>clearInterval(timer);},[]);
  const sorted=[...rows].sort((a,b)=>(a.event_date||'9999-12-31').localeCompare(b.event_date||'9999-12-31')||(a.start_time||'').localeCompare(b.start_time||''));
  const future=sorted.filter(x=>getTimelineState(x,now)==='upcoming');
  const nextId=future[0]?.id;
  const stateFor=row=>{const state=getTimelineState(row,now);return state==='upcoming'&&row.id===nextId?'next-upcoming':state;};
  const filters=[['All','All'],['Next upcoming','next-upcoming'],['Ongoing','ongoing'],['Upcoming','upcoming'],['Completed','completed'],['Unscheduled','unscheduled']];
  const visible=sorted.filter(row=>filtersSelected.includes('All')||filtersSelected.includes(stateFor(row)));
  const toggleTimelineFilter=key=>setFiltersSelected(current=>key==='All'?['All']:(current.includes(key)?(current.filter(x=>x!==key).length?current.filter(x=>x!==key):['All']):[...current.filter(x=>x!=='All'),key]));
  const grouped=phases.map(phase=>({phase,items:visible.filter(x=>(x.phase||'Pre-Wedding')===phase)}));
  const [month,setMonth]=useState(()=>new Date());
  const first=new Date(month.getFullYear(),month.getMonth(),1), offset=(first.getDay()+6)%7, daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const dateKey=d=>`${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const counts=Object.fromEntries(filters.map(([label,key])=>[key,key==='All'?rows.length:rows.filter(r=>stateFor(r)===key).length]));
  return <div className="timeline-planner">
    <div className="timeline-view-tabs">{['Timeline','Calendar','List'].map(v=><button key={v} className={view===v?'active':''} onClick={()=>setView(v)}>{v}</button>)}</div>
    <div className="timeline-filter-bar" aria-label="Filter timeline events">{filters.map(([label,key])=><button key={key} type="button" className={`timeline-filter ${filtersSelected.includes(key)?'active':''} filter-${key}`} onClick={()=>toggleTimelineFilter(key)} aria-pressed={filtersSelected.includes(key)}>{label}<span>{counts[key]}</span></button>)}</div>
    {view==='Calendar'?<div className="timeline-calendar"><div className="timeline-calendar-head"><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}>‹</button><h3>{month.toLocaleDateString('en-MY',{month:'long',year:'numeric'})}</h3><button onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}>›</button></div><div className="timeline-calendar-grid">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><b key={d}>{d}</b>)}{Array.from({length:offset},(_,i)=><span key={'blank'+i}/>)}{Array.from({length:daysInMonth},(_,i)=>{const d=i+1,items=visible.filter(x=>x.event_date===dateKey(d));return <div className={`timeline-day ${items.length?'has-event':''}`} key={d}><b>{d}</b>{items.slice(0,3).map(x=><small className={`calendar-${stateFor(x)}`} key={x.id} title={x.title}>{x.title}</small>)}</div>})}</div></div>:null}
    {view==='Timeline'?grouped.map(g=><section className="timeline-phase" key={g.phase}><div className="timeline-phase-head"><h3>{g.phase}</h3><span>{g.items.length} events</span></div>{g.items.length?<div className="timeline-track">{g.items.map(row=><TimelineEvent key={row.id} row={row} state={stateFor(row)} onEdit={onEdit} onDelete={onDelete}/>)}</div>:<p className="timeline-empty">No events match this filter.</p>}</section>):null}
    {view==='List'?<div className="timeline-event-list">{visible.map(row=><TimelineEvent key={row.id} row={row} state={stateFor(row)} onEdit={onEdit} onDelete={onDelete}/>)}</div>:null}
    {visible.length===0&&view!=='Timeline'&&<p className="timeline-empty">No events match this filter.</p>}
    <p className="timeline-tip">Live status uses Malaysia date and time. Completed events stay visible but are shown more quietly. Use the filters to focus on what needs attention.</p>
  </div>
}
function TimelineEvent({row,state,onEdit,onDelete}){const labels={'completed':'Completed','ongoing':'Ongoing','next-upcoming':'Next upcoming','upcoming':'Upcoming','unscheduled':'Date to be set'};return <article className={`timeline-event timeline-state-${state}`}><div className="timeline-spine"><span className="timeline-dot"/></div><div className="timeline-event-content"><div className="timeline-event-date-row"><div className="timeline-event-date">{row.event_date?dateLabel(row.event_date):'Date to be set'}{row.start_time&&<span className="timeline-event-time">{row.start_time}</span>}</div><span className={`timeline-state-pill ${state}`}>{labels[state]}</span></div><div className="timeline-event-body"><b>{row.title}</b><div className="timeline-event-person-row"><span>Person in charge: {row.person_in_charge||'Both'}</span><div className="timeline-event-actions"><button className="icon-btn" onClick={()=>onEdit(row)} title="Edit"><Pencil size={14}/></button><button className="icon-btn danger" onClick={()=>onDelete(row.id)} title="Delete"><Trash2 size={14}/></button></div></div>{row.description&&<small>{row.description}</small>}</div></div></article>}

function GuestList({rows,onEdit,onDelete}){
  const estimatedTotal=rows.reduce((sum,row)=>sum+Math.max(0,Number(row.estimated_pax||0)),0);
  const groups=Object.entries(rows.reduce((acc,row)=>{const category=row.category||'Uncategorised';(acc[category]??=[]).push(row);return acc;},{})).sort(([a],[b])=>a.localeCompare(b));
  return <div className="guest-module guest-module-refined">
    <section className="guest-estimated-card">
      <small>Estimated Guests</small>
      <b>{estimatedTotal}</b>
      <span>Total expected attendance</span>
    </section>
    <section className="guest-category-summary">
      <h3>Guests by Category</h3>
      {groups.length?groups.map(([category,items])=>{
        const pax=items.reduce((sum,row)=>sum+Math.max(0,Number(row.estimated_pax||0)),0);
        const percentage=estimatedTotal?Math.round(pax/estimatedTotal*1000)/10:0;
        return <div className="guest-category-summary-row" key={category}>
          <div className="guest-category-summary-top"><b>{category}</b><strong>{pax} pax</strong></div>
          <div className="guest-category-summary-bottom"><div className="guest-category-summary-track"><span style={{width:`${percentage}%`}}/></div><small>{percentage}%</small></div>
        </div>;
      }):<p className="guest-summary-empty">Guest categories will appear here once you add entries.</p>}
    </section>
    <div className="guest-list-heading"><div><h2>Guest List</h2><p>Organise your people by family, friends or any category you create.</p></div></div>
    {rows.length===0?<div className="empty-state"><div className="empty-icon"><Users size={27}/></div><h3>No guests added yet</h3><p>Add a family, group or individual name, choose a category and estimate how many people may attend.</p></div>:<div className="guest-category-groups">{groups.map(([category,items])=>{
      const pax=items.reduce((sum,row)=>sum+Math.max(0,Number(row.estimated_pax||0)),0);
      return <section className="guest-category-group" key={category}>
        <div className="guest-category-heading"><h3>{category}</h3><strong>{pax} pax</strong></div>
        <div className="guest-card-grid guest-card-grid-simple">{items.map(row=><article className="guest-card guest-card-simple" key={row.id}>
          <div className="guest-card-top"><div className="guest-avatar"><Users size={17}/></div><div className="guest-card-name"><h3>{row.name||'Unnamed guest'}</h3></div><strong className="guest-pax-count">{Math.max(0,Number(row.estimated_pax||0))} <small>pax</small></strong><button className="icon-btn" onClick={()=>onEdit(row)} title="Edit guest" aria-label={`Edit ${row.name||'guest'}`}><Pencil size={15}/></button><button className="icon-btn danger" onClick={()=>onDelete(row.id)} title="Delete guest" aria-label={`Delete ${row.name||'guest'}`}><Trash2 size={15}/></button></div>
        </article>)}</div>
      </section>;
    })}</div>}
  </div>
}

function budgetCategoryIcon(category){const value=String(category||'').toLowerCase();if(value.includes('venue'))return Landmark;if(value.includes('cater')||value.includes('food'))return Utensils;if(value.includes('attire')||value.includes('beauty')||value.includes('makeup'))return Heart;if(value.includes('photo')||value.includes('video'))return Camera;if(value.includes('hantaran')||value.includes('gift'))return Gift;if(value.includes('decor')||value.includes('flower'))return Flower2;if(value.includes('transport'))return Store;if(value.includes('ring')||value.includes('accessor'))return CircleDollarSign;return Shapes;}

function BudgetOverview({rows}){
  const actual=rows.reduce((sum,r)=>sum+Number(r.actual_amount||0),0);
  const paid=rows.reduce((sum,r)=>sum+Number(r.deposit_paid||0),0);
  const outstanding=rows.reduce((sum,r)=>sum+Math.max(0,Number(r.actual_amount||0)-Number(r.deposit_paid||0)),0);
  const grouped=Object.values(rows.reduce((acc,r)=>{const key=r.category||'Other';if(!acc[key])acc[key]={category:key,actual:0,paid:0,count:0};acc[key].actual+=Number(r.actual_amount||0);acc[key].paid+=Number(r.deposit_paid||0);acc[key].count+=1;return acc;},{})).sort((a,b)=>b.actual-a.actual);
  return <div className="budget-overview">
    <div className="budget-summary-grid">
      <div className="budget-summary-card budget-summary-primary"><small>Actual Spending</small><b>{money(actual)}</b><span>Recorded actual costs</span></div>
      <div className="budget-summary-card budget-summary-paid"><small>Paid So Far</small><b>{money(paid)}</b><span>Deposits / payments entered</span></div>
      <div className="budget-summary-card budget-summary-accent"><small>Outstanding Balance</small><b>{money(outstanding)}</b><span>Actual cost minus paid</span></div>
    </div>
    <div className="budget-category-panel"><div className="panel-heading"><h3>Spending by Category</h3><span>{grouped.length} {grouped.length===1?'category':'categories'}</span></div>{grouped.length?grouped.map(item=>{const Icon=budgetCategoryIcon(item.category);const balance=Math.max(0,item.actual-item.paid);const pct=actual?Math.min(100,item.actual/actual*100):0;return <div className="budget-category-row" key={item.category}><div className="budget-category-top"><div className="budget-category-name"><span className="budget-category-icon"><Icon size={17}/></span><b>{item.category}</b></div><strong>{money(item.actual)}</strong></div><div className="budget-category-bar"><span style={{width:`${pct}%`}}/></div><div className="budget-category-metrics"><div><small>Actual Cost</small><b>{money(item.actual)}</b></div><div><small>Paid</small><b className="paid-value">{money(item.paid)}</b></div><div><small>Balance</small><b className="balance-value">{money(balance)}</b></div></div></div>}):<p className="budget-empty-note">Add your first expense to see the category breakdown.</p>}</div>
  </div>;
}

function ChecklistDashboard({tasks,onToggleTask}){
  const completed=tasks.filter(t=>t.status==='Completed').length;
  const remaining=Math.max(0,tasks.length-completed);
  const pct=tasks.length?Math.round(completed/tasks.length*100):0;
  const upcoming=tasks.filter(t=>t.status!=='Completed').sort((a,b)=>(a.due_date||'9999-12-31').localeCompare(b.due_date||'9999-12-31')).slice(0,3);
  const categoryNames=['Planning & Admin','Venue & Setup','Attire & Beauty','Food & Catering','Guests & Invitations'];
  const categoryIcons=[ClipboardList,Landmark,Flower2,Utensils,Users];
  const categories=categoryNames.map((name,i)=>{const aliases=name==='Venue & Setup'?['Venue & Setup','Venue & Ceremony']:[name];const items=tasks.filter(t=>aliases.includes(t.category));return {name,Icon:categoryIcons[i],done:items.filter(t=>t.status==='Completed').length,total:items.length};});
  return <section className="checklist-dashboard-overview">
    <div className="checklist-dashboard-heading"><div><h1>Wedding Checklist</h1><p>Every little detail, thoughtfully planned.</p></div></div>
    <div className="checklist-dashboard-stats">
      <article className="checklist-dashboard-stat total"><small>Total Tasks</small><div className="checklist-dashboard-stat-number"><b>{tasks.length}</b><ClipboardList size={25}/></div></article>
      <article className="checklist-dashboard-stat completed"><small>Completed</small><div className="checklist-dashboard-stat-number"><b>{completed}</b><CheckCircle2 size={25}/></div></article>
    </div>
    <article className="checklist-dashboard-todo"><div className="checklist-dashboard-todo-top"><b>Tasks To Do</b><strong>{remaining}</strong></div><div className="checklist-dashboard-track"><span style={{width:`${pct}%`}}/></div><div className="checklist-dashboard-labels"><span>{pct}% completed</span><span>{100-pct}% remaining</span></div></article>
    <article className="checklist-dashboard-panel checklist-dashboard-upcoming"><h2>Upcoming Tasks</h2><div className="checklist-dashboard-divider"/>{upcoming.length?upcoming.map(task=>{const date=dashboardDateTile(task.due_date);return <div className="checklist-dashboard-task" key={task.id}><div className="checklist-dashboard-date">{date?<><span>{date.month}</span><b>{date.day}</b></>:<><span>NO</span><b>DATE</b></>}</div><div className="checklist-dashboard-task-copy"><b>{task.title||'Untitled task'}</b><small>{task.category||'Uncategorised'} · {task.assigned_to||'Both'}</small></div><label className="task-check"><input type="checkbox" checked={task.status==='Completed'} onChange={()=>onToggleTask(task)} aria-label={`Mark ${task.title} complete`}/><span className="task-checkmark"><Check size={13}/></span></label></div>}):<EmptyMini text="All caught up. Your upcoming tasks will appear here."/>}</article>
    <article className="checklist-dashboard-panel checklist-dashboard-progress"><h2>Checklist Progress</h2><div className="checklist-dashboard-divider"/>{categories.map(({name,Icon,done,total})=><div className="checklist-dashboard-category" key={name}><div className="checklist-dashboard-category-top"><Icon size={20}/><b>{name}</b><span>{done} / {total}</span></div><div className="checklist-dashboard-category-track"><span style={{width:`${total?done/total*100:0}%`}}/></div></div>)}</article>
  </section>;
}

function Stat({icon:Icon,label,value,hint}){return <div className="stat-card"><div className="stat-icon"><Icon size={18}/></div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-hint">{hint}</div></div>}
function EmptyMini({text}){return <div className="empty-mini">{text}</div>}
function HantaranBoard({rows,onEdit,onDelete}){
  const [manageSide,setManageSide]=useState(null);
  const [manageAction,setManageAction]=useState('edit');
  const [selectedItem,setSelectedItem]=useState(null);
  const sides=['Pihak Lelaki','Pihak Perempuan'];
  if(!rows.length)return <div className="empty-state"><div className="empty-icon"><Gift size={28}/></div><h3>Your hantaran list starts here</h3><p>Add an item with its amount and choose which side it belongs to.</p></div>;
  const close=()=>{setManageSide(null);setSelectedItem(null);};
  const chooseItem=item=>{if(manageAction==='delete'){if(window.confirm(`Delete “${item.name||'this item'}”?`)){onDelete(item.id);close();}}else{close();onEdit(item);}};
  return <>
    <div className="hantaran-simple-list">{sides.map(side=>{const items=rows.filter(r=>r.side===side);const total=items.reduce((sum,r)=>sum+Number(r.amount??(Number(r.quantity||1)*Number(r.unit_price||0))),0);return <section className="hantaran-simple-side" key={side}><div className="hantaran-simple-heading"><h3>{side}</h3><strong>{money(total)}</strong></div>{items.length?items.map(item=><article className="hantaran-simple-row" key={item.id}><div><b>{item.name||'Untitled item'}</b>{item.product_url&&<a className="journal-link-button" href={item.product_url} target="_blank" rel="noreferrer"><ExternalLink size={14}/> View Item</a>}</div><strong>{money(item.amount??(Number(item.quantity||1)*Number(item.unit_price||0)))}</strong></article>):<p className="hantaran-empty-side">No items added yet.</p>}<div className="hantaran-side-actions"><button type="button" onClick={()=>{setManageSide(side);setManageAction('edit')}}><Pencil size={14}/> Edit</button><button type="button" className="danger-text" onClick={()=>{setManageSide(side);setManageAction('delete')}}><Trash2 size={14}/> Delete</button></div></section>})}</div>
    {manageSide&&<div className="modal-backdrop" onClick={close}><section className="hantaran-manage-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">{manageAction==='edit'?'EDIT HANTARAN':'DELETE HANTARAN'}</span><h2>{manageAction==='edit'?'Choose an item to edit':'Choose an item to delete'}</h2><p>{manageSide}</p></div><button type="button" className="icon-btn" onClick={close}><X/></button></div><div className="hantaran-manage-items">{rows.filter(item=>item.side===manageSide).length?rows.filter(item=>item.side===manageSide).map(item=><button type="button" className="hantaran-manage-item" key={item.id} onClick={()=>chooseItem(item)}><span><b>{item.name||'Untitled item'}</b><small>{money(item.amount??(Number(item.quantity||1)*Number(item.unit_price||0)))}</small></span><span className={manageAction==='delete'?'danger-text':''}>{manageAction==='edit'?'Edit item':'Delete item'}</span></button>):<p className="hantaran-empty-side">No items in this section yet.</p>}</div><div className="modal-actions"><button type="button" className="secondary" onClick={close}>Close</button></div></section></div>}
  </>;
}
function GiftWishlistBoard({rows,onEdit,onDelete}){
  if(!rows.length)return <div className="empty-state"><div className="empty-icon"><Heart size={28}/></div><h3>Your gift wishlist starts here</h3><p>Add gift ideas and product links here. You can later transfer this list to your RSVP website.</p></div>;
  return <div className="gift-wishlist-grid">{rows.map(row=><article className="gift-wishlist-card" key={row.id}><div className="gift-wishlist-image">{row.image_url?<img src={row.image_url} alt={row.name||'Gift'} loading="lazy"/>:<div><Gift size={27}/><span>Gift idea</span></div>}</div><div className="gift-wishlist-body"><h3>{row.name||'Untitled gift'}</h3>{row.price!==undefined&&row.price!==''&&<strong>{money(row.price)}</strong>}{row.notes&&<p>{row.notes}</p>}<div className="gift-wishlist-actions">{row.product_url&&<a className="journal-link-button" href={row.product_url} target="_blank" rel="noreferrer"><ExternalLink size={14}/> View Product</a>}<button className="icon-btn" onClick={()=>onEdit(row)} title="Edit"><Pencil size={15}/></button><button className="icon-btn danger" onClick={()=>onDelete(row.id)} title="Delete"><Trash2 size={15}/></button></div></div></article>)}</div>;
}

function ModulePage({page,config,rows,allChecklistRows=[],allBudgetRows=[],budgetLimit=0,query,setQuery,onAdd,onEdit,onDelete,hantaranSide,setHantaranSide,onToggleTask,onToggleVendorExpense,onDeleteVendor}){
  const [checklistFilter,setChecklistFilter]=useState('All');
  const [collapsedCategories,setCollapsedCategories]=useState({});
  const descriptions={Checklist:'All the little steps that bring the big day together.',Budget:'Keep every ringgit in view, from first quote to final payment.',Guests:'A thoughtful list of everyone you want by your side.',Vendors:'The people helping make your day happen.',Hantaran:'Every tray, detail and finishing touch, in one place.',Timeline:'Give every moment of the day its own place.','Gift wishlist':'A little registry of things you would both love.'};
  const total=rows.length;
  const displayedRows=page==='Hantaran'&&hantaranSide!=='All'?rows.filter(r=>r.side===hantaranSide):rows;
  const sideTotal=side=>rows.filter(r=>r.side===side).reduce((sum,r)=>sum+Number(r.amount??(Number(r.quantity||1)*Number(r.unit_price||0))),0);
  return <section>{page==='Checklist'?<><ChecklistDashboard tasks={allChecklistRows} onToggleTask={onToggleTask}/><div className="checklist-full-heading"><div><h2>All Tasks</h2><span>{allChecklistRows.length} tasks</span></div><button className="primary" onClick={onAdd}><Plus size={17}/> Add task</button></div></>:<PageHeading kicker="YOUR WEDDING, YOUR WAY" title={page} desc={descriptions[page]} action={<button className={page==='Hantaran'?'primary hantaran-add-button':'primary'} onClick={onAdd}><Plus size={17}/> Add {config.singular}</button>}/>}
    {page==='Budget'&&<BudgetOverview rows={allBudgetRows}/>}
    {page==='Hantaran'&&<><div className="hantaran-summary hantaran-editorial-summary"><div className="hantaran-summary-kicker"><span>✦ THE EXCHANGE OF GIFTS ✦</span><Sparkles size={17}/></div><h2>A Gift of Love</h2><p>Thoughtfully prepared for both sides.</p><div className="hantaran-summary-sides"><div><small>PIHAK LELAKI</small><b>{money(sideTotal('Pihak Lelaki'))}</b></div><div><small>PIHAK PEREMPUAN</small><b>{money(sideTotal('Pihak Perempuan'))}</b></div></div><div className="hantaran-combined-total"><span>Combined Total</span><b>{money(sideTotal('Pihak Lelaki')+sideTotal('Pihak Perempuan'))}</b></div></div><div className="hantaran-browse-panel"><span className="hantaran-browse-label">HANTARAN COLLECTION</span><div className="hantaran-tabs">{['All','Pihak Lelaki','Pihak Perempuan'].map(side=><button key={side} className={hantaranSide===side?'selected':''} onClick={()=>setHantaranSide(side)}>{side==='Pihak Lelaki'?'Lelaki':side==='Pihak Perempuan'?'Perempuan':side}</button>)}</div></div></>}{page!=='Checklist'&&<div className="module-toolbar"><div className="searchbox"><Search size={16}/><input placeholder={`Search ${page.toLowerCase()}…`} value={query} onChange={e=>setQuery(e.target.value)}/></div><span className="record-count">{total} {total===1?'record':'records'}</span></div>}
    {displayedRows.length===0&&page!=='Guests'?<div className="empty-state"><div className="empty-icon"><Flower2 size={28}/></div><h3>Nothing here just yet</h3><p>Your {config.singular} details will live here. Start with one small step.</p><button className="secondary" onClick={onAdd}><Plus size={16}/> Add your first {config.singular}</button></div>:
    page==='Timeline'?<TimelinePlanner rows={displayedRows} onEdit={onEdit} onDelete={onDelete}/>:page==='Hantaran'?<HantaranBoard rows={displayedRows} onEdit={onEdit} onDelete={onDelete}/>:page==='Checklist'?<><div className="module-toolbar checklist-toolbar"><div className="searchbox"><Search size={16}/><input placeholder="Search tasks..." value={query} onChange={e=>setQuery(e.target.value)}/></div><span className="record-count">{allChecklistRows.length} tasks</span></div><div className="checklist-filter">{['All','Not Done','Done'].map(option=><button type="button" key={option} className={checklistFilter===option?'active':''} onClick={()=>setChecklistFilter(option)}>{option}</button>)}</div><div className="checklist-groups">{[...new Set(['Planning & Admin','Venue & Setup','Attire & Beauty','Food & Catering','Guests & Invitations','Hantaran & Gifts','Photography & Media','Ceremony & Reception','Others',...allChecklistRows.map(r=>r.category||'Uncategorised')])].sort((a,b)=>a==='Others'?1:b==='Others'?-1:0).map(category=>{const allCategoryRows=allChecklistRows.filter(r=>(r.category||'Uncategorised')===category);const categoryRows=displayedRows.filter(r=>(r.category||'Uncategorised')===category);const visibleRows=categoryRows.filter(r=>checklistFilter==='All'||(checklistFilter==='Done'?r.status==='Completed':r.status!=='Completed'));const CategoryIcon=({'Planning & Admin':ClipboardList,'Venue & Setup':Landmark,'Attire & Beauty':Flower2,'Food & Catering':Utensils,'Guests & Invitations':Users,'Hantaran & Gifts':Gift,'Photography & Media':Camera,'Ceremony & Reception':HeartHandshake})[category]||Shapes;return <section className="checklist-category-group" key={category}><div className="checklist-category-heading"><span className="checklist-category-title"><CategoryIcon size={20}/><h3>{category}</h3></span><span className="checklist-category-count">{allCategoryRows.filter(r=>r.status==='Completed').length} / {allCategoryRows.length}</span><button className="icon-btn checklist-category-menu" type="button" aria-label={`${collapsedCategories[category]?'Expand':'Collapse'} ${category}`} title={collapsedCategories[category]?'Expand category':'Collapse category'} onClick={()=>setCollapsedCategories(current=>({...current,[category]:!current[category]}))}><MoreVertical size={17}/></button></div><div className="checklist-category-progress"><span style={{width:`${allCategoryRows.length?allCategoryRows.filter(r=>r.status==='Completed').length/allCategoryRows.length*100:0}%`}}/></div>{!collapsedCategories[category]&&<div className="checklist-task-list">{visibleRows.map(row=>{const date=dashboardDateTile(row.due_date);return <article className={`checklist-task-row ${row.status==='Completed'?'is-done':''}`} key={row.id}><div className="checklist-task-date">{date?<><span>{date.month}</span><b>{date.day}</b></>:<><span>NO</span><b>DATE</b></>}</div><div className="checklist-task-copy"><b>{row.title||'Untitled'}</b><small>{row.assigned_to||'Both'}</small></div><label className="record-task-check"><input type="checkbox" checked={row.status==='Completed'} onChange={()=>onToggleTask(row)} aria-label={`Mark ${row.title} complete`}/><span><Check size={13}/></span></label></article>})}</div>}</section>})}</div></>:page==='Guests'?<GuestList rows={displayedRows} onEdit={onEdit} onDelete={onDelete}/>:page==='Vendors'?<div className="vendor-groups">{[...new Set(displayedRows.map(r=>r.category||'Uncategorised'))].sort((a,b)=>a.localeCompare(b)).map(category=><section className="vendor-category-group" key={category}><div className="checklist-category-heading"><h3>{category}</h3><span>{displayedRows.filter(r=>(r.category||'Uncategorised')===category).length} vendors</span></div><div className="vendor-card-grid">{displayedRows.filter(r=>(r.category||'Uncategorised')===category).map(row=><article className="vendor-card" key={row.id}><div className="vendor-card-photo">{row.image_url?<img src={row.image_url} alt={row.name} loading="lazy" onError={e=>{e.currentTarget.style.display='none';e.currentTarget.parentElement.classList.add('image-failed')}}/>:<div className="vendor-photo-placeholder"><Store size={25}/><span>Vendor photo</span></div>}</div><div className="vendor-card-body"><div className="vendor-card-title"><h3>{row.name}</h3><span>{money(row.agreed_price||0)}</span></div>{row.notes&&<p className="vendor-notes">{row.notes}</p>}</div><div className="vendor-card-footer"><div className="vendor-shortcuts vendor-icon-actions">{row.phone&&<><a href={`tel:${String(row.phone).replace(/[^+0-9]/g,'')}`} title={`Call ${row.phone}`} aria-label="Call vendor"><Phone size={16}/></a><a href={`https://wa.me/${String(row.phone).replace(/[^0-9]/g,'')}`} target="_blank" rel="noreferrer" title="WhatsApp" aria-label="WhatsApp vendor"><MessageCircle size={16}/></a></>}{row.website&&<a href={/^https?:\/\//i.test(row.website)?row.website:`https://${row.website}`} target="_blank" rel="noreferrer" title="Visit vendor website" aria-label="Visit vendor"><ExternalLink size={16}/></a>}<button type="button" onClick={()=>onEdit(row)} title="Edit vendor" aria-label="Edit vendor"><Pencil size={16}/></button><button type="button" className="vendor-delete-shortcut" onClick={()=>onDeleteVendor(row)} title="Delete vendor" aria-label="Delete vendor"><Trash2 size={16}/></button></div><label className="vendor-expense-toggle"><span>{row.expense_id?'Selected for expenses':'Choose for expenses'}</span><input type="checkbox" checked={Boolean(row.expense_id)} onChange={()=>onToggleVendorExpense(row)} aria-label="Choose vendor for expenses"/></label></div></article>)}</div></section>)}</div>:page==='Gift wishlist'?<GiftWishlistBoard rows={displayedRows} onEdit={onEdit} onDelete={onDelete}/>:page==='Budget'?<div className="budget-record-list">{[...new Set(displayedRows.map(r=>r.category||'Other'))].map(category=>{const categoryRows=displayedRows.filter(r=>(r.category||'Other')===category);return <section className="budget-expense-group" key={category}><div className="budget-expense-group-heading"><b>{category}</b><span>{categoryRows.length} {categoryRows.length===1?'ITEM':'ITEMS'}</span></div>{categoryRows.map(row=>{const actual=Number(row.actual_amount||0),paid=Number(row.deposit_paid||0),remaining=Math.max(0,actual-paid);return <article className="budget-expense-row" key={row.id}><div className="budget-expense-row-heading"><h3>{row.name||'Untitled expense'}</h3><div className="budget-expense-actions"><button className="icon-btn" onClick={()=>onEdit(row)} title="Edit"><Pencil size={15}/></button><button className="icon-btn danger" onClick={()=>onDelete(row.id)} title="Delete"><Trash2 size={15}/></button></div></div><div className="budget-record-values budget-record-values-three"><div><small>Actual Cost</small><b>{money(actual)}</b></div><div><small>Paid</small><b className="paid-value">{money(paid)}</b></div><div><small>Balance</small><b className="balance-value">{money(remaining)}</b></div></div></article>})}</section>})}</div>:<div className="record-list">{displayedRows.map(row=><article className="record-card" key={row.id}><div className="record-main"><div className="record-symbol">{page==='Guests'?<Users/>:page==='Budget'?<Wallet/>:page==='Hantaran'?<Gift/>:page==='Timeline'?<CalendarDays/>:page==='Vendors'?<Store/>:page==='Gift wishlist'?<Heart/>:<CheckSquare/>}</div><div className="record-copy"><b>{row[config.title]||'Untitled'}</b><span>{config.subtitle(row)}{page==='Hantaran'?` · ${money(Number(row.quantity||1)*Number(row.unit_price||0))}`:''}</span></div></div><div className="record-meta">{row.status&&<span className={`pill ${row.status.toLowerCase().replaceAll(' ','-')}`}>{row.status}</span>}{row.rsvp_status&&<span className="pill">{row.rsvp_status}</span>}{row.actual_amount!==undefined&&<b>{money(row.actual_amount)}</b>}{row.price!==undefined&&<b>{money(row.price)}</b>}{row.due_date&&<small>{dateLabel(row.due_date)}</small>}<button className="icon-btn" onClick={()=>onEdit(row)} title="Edit"><Pencil size={15}/></button><button className="icon-btn danger" onClick={()=>onDelete(row.id)} title="Delete"><Trash2 size={15}/></button></div></article>)}</div>}
  </section>
}
export default App;
