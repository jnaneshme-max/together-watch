import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, onValue, update } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDBMWVHtXu5AsH_Q8VoFVViwTLNWkWAz74",
  authDomain: "together-watch-f504b.firebaseapp.com",
  databaseURL: "https://together-watch-f504b-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "together-watch-f504b",
  appId: "1:106545624712:web:f6bb37c6df5d6fab2ad13d"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const authReady = signInAnonymously(auth);
const db = getDatabase(app);

const $ = id => document.getElementById(id);

const home = $("home");
const room = $("room");
const player = $("player");
const status = $("status");

let roomCode = "";
let roomRef = null;
let unsubscribe = null;
let applyingRemote = false;
let currentSourceKey = "";
let ytPlayer = null;
let ytReady = false;
let ytLastTime = 0;
let ytLastWall = Date.now();
let ytLastState = -1;
let pendingAction = null;
let latestRoomData = null;
let videoPoll = null;

function code() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function say(message) {
  status.textContent = message;
}

function showRoom(c) {
  roomCode = c;
  home.classList.add("hidden");
  room.classList.remove("hidden");
  $("roomCode").textContent = c;
  $("roomName").textContent = "Movie room " + c;
}

function sourceKey(source) {
  return source ? JSON.stringify({
    type: source.type,
    id: source.id || "",
    url: source.url || ""
  }) : "";
}

function sendAction(action, time) {
  if (!roomRef || applyingRemote) return;

  update(roomRef, {
    action,
    time: Number(time) || 0,
    sender: auth.currentUser.uid,
    updatedAt: Date.now()
  });
}

function loadYouTubeAPI() {
  return new Promise((resolve, reject) => {
    if (window.YT && window.YT.Player) {
      resolve();
      return;
    }

    window.onYouTubeIframeAPIReady = () => resolve();

    const existing = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );

    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = reject;
      document.head.appendChild(script);
    }
  });
}

async function createYouTubePlayer(id) {
  ytReady = false;
  ytPlayer = null;
  player.innerHTML = '<div id="ytPlayer"></div>';

  try {
    await loadYouTubeAPI();

    ytPlayer = new YT.Player("ytPlayer", {
      videoId: id,
      width: "100%",
      height: "100%",
      playerVars: {
        playsinline: 1,
        controls: 1,
        rel: 0
      },
      events: {
        onReady: () => {
          ytReady = true;
          ytLastTime = 0;
          ytLastWall = Date.now();
          say("YouTube ready · Sync enabled");

          if (pendingAction) {
            const action = pendingAction;
            pendingAction = null;
            applyAction(action);
          }
        },

        onStateChange: event => {
          if (applyingRemote) return;

          const time = ytPlayer.getCurrentTime();

          if (event.data === YT.PlayerState.PLAYING) {
            sendAction("play", time);
          } else if (event.data === YT.PlayerState.PAUSED) {
            sendAction("pause", time);
          }
        },
onAutoplayBlocked: () => {
  say("YouTube blocked autoplay. Tap Play once on this phone.");
      }
    });
  } catch (error) {
    say("YouTube player failed to load. Refresh and try again.");
  }
}

function loadSource(source, publish = true, file = null) {
  currentSourceKey = sourceKey(source);

  if (source.type === "youtube") {
    createYouTubePlayer(source.id);

  } else if (source.type === "direct") {
    player.innerHTML =
      '<video id="movie" controls playsinline></video>';

    const v = $("movie");
    v.src = source.url;
    bindVideo(v);

  } else if (source.type === "local") {
    if (file) {
      player.innerHTML =
        '<video id="movie" controls playsinline></video>';

      const v = $("movie");
      v.src = URL.createObjectURL(file);
      bindVideo(v);
      say("Local video ready · Sync enabled");
    } else {
      player.innerHTML =
        '<div class="placeholder">🎬<br><span>Both users must select the same local video file.</span></div>';

      say("Select the same local video file on both phones.");
    }
  }

  if (publish && roomRef) {
    update(roomRef, {
      source,
      action: "pause",
      time: 0,
      sender: auth.currentUser.uid,
      updatedAt: Date.now()
    });
  }
}

function bindVideo(v) {
  v.addEventListener("play", () => {
    sendAction("play", v.currentTime);
  });

  v.addEventListener("pause", () => {
    if (!v.ended) sendAction("pause", v.currentTime);
  });

  v.addEventListener("seeked", () => {
    sendAction("seek", v.currentTime);
  });
}

function applyAction(data) {
  if (!data) return;

  applyingRemote = true;

  const time = Number(data.time) || 0;

  if (ytPlayer && ytReady &&
      currentSourceKey.includes('"youtube"')) {

    const current = ytPlayer.getCurrentTime();

    if (Math.abs(current - time) > 1.5) {
      ytPlayer.seekTo(time, true);
    }

    if (data.action === "play") {
      ytPlayer.playVideo();
    } else {
      ytPlayer.pauseVideo();
    }

  } else {
    const v = $("movie");

    if (v && v.readyState >= 1) {
      if (Math.abs(v.currentTime - time) > 1.5) {
        v.currentTime = time;
      }

      if (data.action === "play") {
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    } else if (currentSourceKey.includes('"youtube"')) {
      pendingAction = data;
    }
  }

  setTimeout(() => {
    applyingRemote = false;
  }, 900);
}

async function enter(c, create = false) {
  await authReady;

  roomCode = c;
  roomRef = ref(db, "rooms/" + c);
  showRoom(c);

  if (create) {
    await set(roomRef, {
      createdAt: Date.now(),
      source: null,
      action: "pause",
      time: 0
    });
  }

  if (unsubscribe) unsubscribe();

  unsubscribe = onValue(roomRef, snap => {
    const data = snap.val();

    if (!data) {
      say("Room not found. Check the code.");
      return;
    }

    latestRoomData = data;

    if (data.source) {
      const key = sourceKey(data.source);

      if (key !== currentSourceKey) {
        loadSource(data.source, false);
      }
    }

    if (data.action && data.sender !== auth.currentUser.uid) {
      applyAction(data);
    }

    say("Connected · Share code " + c);
  });
}

function getYoutubeId(url) {
  try {
    const u = new URL(url);

    if (u.hostname.includes("youtu.be")) {
      return u.pathname.slice(1);
    }

    if (u.hostname.includes("youtube.com")) {
      return u.searchParams.get("v") ||
        u.pathname.split("/").pop();
    }
  } catch {}

  return null;
}

function startSyncPolling() {
  if (videoPoll) clearInterval(videoPoll);

  videoPoll = setInterval(() => {
    if (applyingRemote) return;

    let currentTime = null;
    let playing = false;

    if (ytPlayer && ytReady) {
      const state = ytPlayer.getPlayerState();
      currentTime = ytPlayer.getCurrentTime();
      playing = state === YT.PlayerState.PLAYING;
    } else {
      const v = $("movie");
      if (!v) return;

      currentTime = v.currentTime;
      playing = !v.paused && !v.ended;
    }

    const now = Date.now();
    const expected = ytLastTime +
      (playing ? (now - ytLastWall) / 1000 : 0);

    if (Math.abs(currentTime - expected) > 1.5) {
      sendAction("seek", currentTime);
    }

    ytLastTime = currentTime;
    ytLastWall = now;
  }, 1000);
}

$("createBtn").onclick = () => enter(code(), true);

$("joinBtn").onclick = () => {
  const c = $("roomInput").value.trim().toUpperCase();
  if (c) enter(c);
};

$("copyBtn").onclick = () => {
  navigator.clipboard.writeText(roomCode)
    .then(() => say("Room code copied!"));
};

$("loadYoutube").onclick = () => {
  const id = getYoutubeId($("youtubeUrl").value.trim());

  if (!id) {
    alert("Enter a valid YouTube URL");
    return;
  }

  loadSource({ type: "youtube", id });
};

$("loadDirect").onclick = () => {
  const url = $("directUrl").value.trim();

  if (!/^https?:\/\/.+\.mp4(\?.*)?$/i.test(url)) {
    alert("Use a direct compatible MP4 URL.");
    return;
  }

  loadSource({ type: "direct", url });
};

$("localFile").onchange = e => {
  const file = e.target.files[0];
  if (!file) return;

  loadSource({ type: "local" }, true, file);
};

$("playBtn").onclick = () => {
  if (ytPlayer && ytReady) {
    ytPlayer.playVideo();
    sendAction("play", ytPlayer.getCurrentTime());
    return;
  }

  const v = $("movie");

  if (v) {
    v.play().catch(() => say("Unable to play this video."));
    sendAction("play", v.currentTime);
  } else {
    say("Load a video first.");
  }
};

$("pauseBtn").onclick = () => {
  if (ytPlayer && ytReady) {
    ytPlayer.pauseVideo();
    sendAction("pause", ytPlayer.getCurrentTime());
    return;
  }

  const v = $("movie");

  if (v) {
    v.pause();
    sendAction("pause", v.currentTime);
  } else {
    say("Load a video first.");
  }
};

$("leaveBtn").onclick = () => {
  if (unsubscribe) unsubscribe();
  if (videoPoll) clearInterval(videoPoll);

  room.classList.add("hidden");
  home.classList.remove("hidden");
  player.innerHTML =
    '<div class="placeholder">🎬<br><span>Choose a video source to begin</span></div>';

  roomRef = null;
  currentSourceKey = "";
  ytPlayer = null;
  ytReady = false;
};

document.querySelectorAll(".tab").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll(".tab").forEach(x =>
      x.classList.remove("active")
    );

    b.classList.add("active");

    document.querySelectorAll(".sourcePane").forEach(x =>
      x.classList.add("hidden")
    );

    $(b.dataset.tab + "Pane").classList.remove("hidden");
  };
});

startSyncPolling();

