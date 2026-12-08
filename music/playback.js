const songs = [
  ["moon river", "mXiFHDfvn4A", "41cpvQ2GyGb2BRdIRSsTqK"],
  ["good guy", "ZnnwfgqdEGM", "2JUqYobT8NvARdPmc4ES2x"],
  ["white ferrari", "Dlz_XHeUUis", "2LMkwUfqC6S6s6qDVlEuzV"],
  ["ivy", "AE005nZeF-A", "2ZWlPOoWh0626oTaHrnl2a"],
  ["futura free", "VHGqsnsuA3c", "5k8LB57xOq8UUNVaKWSqrf"]
];
let index = 0, player, ready = false, playWhenReady = false;
const status = document.querySelector("#error");
function select(indexToPlay) {
  index = indexToPlay;
  const [title, video, spotify] = songs[index];
  document.querySelector("h1").textContent = title;
  document.title = title + " · nayel rehman";
  document.querySelector(".source").href = "https://open.spotify.com/track/" + spotify;
  document.querySelector("#stage").setAttribute("aria-label", title + " on the walnut turntable");
  window.dispatchEvent(new Event("songchange"));
  status.textContent = "";
  if (ready) player.loadVideoById(video);
  else playWhenReady = true;
}
export const playback = {
  toggle() {
    if (!ready) { playWhenReady = !playWhenReady; return; }
    if (this.playing) player.pauseVideo(); else player.playVideo();
  },
  next() { select((index + 1) % songs.length); },
  get playing() { return ready && player.getPlayerState() === 1; },
  get duration() { return ready ? player.getDuration() || 0 : 0; },
  get currentTime() { return ready ? player.getCurrentTime() || 0 : 0; },
  get currentSrc() { return songs[index][1]; },
  seek(time) { if (ready) player.seekTo(time, true); }
};
window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player("recording", {
    videoId: songs[index][1],
    playerVars: { playsinline: 1, controls: 0, origin: location.origin },
    events: {
      onReady() {
        ready = true;
        player.getIframe().title = "Frank Ocean official recordings";
        if (playWhenReady) player.loadVideoById(songs[index][1]);
      },
      onStateChange(event) {
        if (event.data === 0 && index + 1 < songs.length) playback.next();
      },
      onError: unavailable,
      onAutoplayBlocked() { status.textContent = "tap the record to play"; }
    }
  });
};
function unavailable() { status.textContent = "recording unavailable here. listen on spotify above."; }
const api = document.createElement("script");
api.src = "https://www.youtube.com/iframe_api";
api.onerror = unavailable;
document.head.append(api);

