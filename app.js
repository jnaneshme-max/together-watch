// 1) Create a Firebase project and enable Realtime Database.
// 2) Paste your Firebase web config below.
// 3) Set Realtime Database rules for testing only as explained in README.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, onValue, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDBMWVHtXu5AsH_Q8VoFVViwTLNWkWAz74",
  authDomain: "together-watch-f504b.firebaseapp.com",
  databaseURL: "https://together-watch-f504b-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "together-watch-f504b",
  appId: "1:106545624712:web:f6bb37c6df5d6fab2ad13d",
};
const configured = !Object.values(firebaseConfig).some(v => v.startsWith("PASTE_"));
let db = null, roomCode = "", roomRef = null, unsubscribe = null, applyingRemote = false;
const $ = id => document.getElementById(id);
const home = $("home"), room = $("room"), player = $("player"), status = $("status");
function code(){return Math.random().toString(36).slice(2,8).toUpperCase()}
function showRoom(c){roomCode=c;home.classList.add("hidden");room.classList.remove("hidden");$("roomCode").textContent=c;$("roomName").textContent="Movie room "+c}
function say(s){status.textContent=s}
function requireFirebase(){if(!configured){say("Firebase setup needed. Follow README first.");alert("Firebase setup is not finished. Open README.txt and add your Firebase config.");return false}return true}
async function enter(c,create=false){
 if(!requireFirebase())return;
  await authReady;
 roomCode=c;roomRef=ref(db,"rooms/"+c);showRoom(c);
 if(create) await set(roomRef,{createdAt:Date.now(),source:null,action:"pause",time:0,updatedAt:Date.now()});
 if(unsubscribe)unsubscribe();
 unsubscribe=onValue(roomRef,snap=>{const data=snap.val();if(!data){say("Room not found. Check the code.");return}
   if(data.source && data.source!==window.currentSource){loadSource(data.source,false)}
   if(data.action && !applyingRemote) applyAction(data);
   say("Connected · share code "+c);
 });
}
function loadSource(source,publish=true){
 window.currentSource=source;
 if(source.type==="youtube"){
   const id=source.id;player.innerHTML=`<iframe id="yt" src="https://www.youtube-nocookie.com/embed/${id}?enablejsapi=1&origin=${location.origin}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
 }else if(source.type==="direct"){
   player.innerHTML=`<video id="movie" controls playsinline src="${escapeAttr(source.url)}"></video>`;
   bindVideo();
 }else if(source.type==="local"){
   player.innerHTML=`<video id="movie" controls playsinline></video>`;
   const v=$("movie");v.src=source.localUrl;bindVideo();
 }
 if(publish && roomRef)update(roomRef,{source:{...source,localUrl:null},action:"pause",time:0,updatedAt:Date.now()});
}
function bindVideo(){
 const v=$("movie"); if(!v)return;
 v.addEventListener("play",()=>sendAction("play",v.currentTime));
 v.addEventListener("pause",()=>{if(!v.ended)sendAction("pause",v.currentTime)});
 v.addEventListener("seeked",()=>sendAction("seek",v.currentTime));
}
function sendAction(action,time){if(!roomRef||applyingRemote)return;update(roomRef,{action,time,updatedAt:Date.now()})}
function applyAction(data){
 const v=$("movie");if(!v)return;
 applyingRemote=true;
 if(Math.abs(v.currentTime-(data.time||0))>1.5)v.currentTime=data.time||0;
 if(data.action==="play")v.play().catch(()=>{});
 if(data.action==="pause"||data.action==="seek")v.pause();
 setTimeout(()=>applyingRemote=false,350);
}
function getYoutubeId(url){try{const u=new URL(url);if(u.hostname.includes("youtu.be"))return u.pathname.slice(1);if(u.hostname.includes("youtube.com"))return u.searchParams.get("v")||u.pathname.split("/").pop();}catch{}return null}
function escapeAttr(s){return String(s).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;")}
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const authReady = signInAnonymously(auth);
if (configured) db = getDatabase(app);
$("createBtn").onclick=()=>enter(code(),true);
$("joinBtn").onclick=()=>{const c=$("roomInput").value.trim().toUpperCase();if(c)enter(c)};
$("copyBtn").onclick=()=>navigator.clipboard.writeText(roomCode).then(()=>say("Room code copied!"));
$("loadYoutube").onclick=()=>{const id=getYoutubeId($("youtubeUrl").value.trim());if(!id){alert("Please enter a valid YouTube URL");return}loadSource({type:"youtube",id})};
$("loadDirect").onclick=()=>{const url=$("directUrl").value.trim();if(!/^https?:\/\/.+\.mp4(\?.*)?$/i.test(url)){alert("Use a direct, compatible MP4 URL.");return}loadSource({type:"direct",url})};
$("localFile").onchange=e=>{const f=e.target.files[0];if(!f)return;loadSource({type:"local",localUrl:URL.createObjectURL(f)},false);say("Local file loaded. Your partner must select the same file too.")};
$("playBtn").onclick=()=>{const v=$("movie");if(v){v.play();sendAction("play",v.currentTime)}else say("For YouTube, use the player controls. Sync controls are not enabled for YouTube in this starter version.")};
$("pauseBtn").onclick=()=>{const v=$("movie");if(v){v.pause();sendAction("pause",v.currentTime)}else say("Use YouTube player controls. YouTube sync is a later upgrade.")};
$("leaveBtn").onclick=()=>{if(unsubscribe)unsubscribe();room.classList.add("hidden");home.classList.remove("hidden");player.innerHTML='<div class="placeholder">🎬<br><span>Choose a video source to begin</span></div>';roomRef=null;window.currentSource=null};
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));b.classList.add("active");document.querySelectorAll(".sourcePane").forEach(x=>x.classList.add("hidden"));$(b.dataset.tab+"Pane").classList.remove("hidden")});
