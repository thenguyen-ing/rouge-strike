// Renders songs away from the main thread, so a new track never makes the picture stutter.
import { SONGS } from './songs.js';
import { renderSong } from './synth.js';
self.onmessage = ({ data: { id, rate } }) => {
  const { L, R, barLen } = renderSong(SONGS[id], rate);
  self.postMessage({ id, L, R, barLen }, [L.buffer, R.buffer]);
};
