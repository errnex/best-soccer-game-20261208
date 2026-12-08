// The match-event feed: the last three things that happened, with the match clock.
// The world appends to state.events (kick-off, goals, keeper saves, throw-ins, half time);
// this module only formats and paints them, newest first.
import { FONT, PALETTE, PITCH } from './config.js';

export function formatFeedClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${total % 60 < 10 ? '0' : ''}${total % 60}`;
}

/** The last three feed lines, newest first: "1:08 GOAL — #9 A. Blaze scores (2-1)". */
export function feedLines(state) {
  return state.events.slice(-3).reverse().map(
    (event) => `${formatFeedClock(event.time)}  ${event.text}`,
  );
}

/** A translucent feed panel in the top-left corner of the pitch. */
export function drawFeed(context, state) {
  const lines = feedLines(state);
  if (lines.length === 0) return;
  const x = PITCH.x + 10;
  const y = PITCH.y + 10;
  const width = 296;
  const height = 30 + lines.length * 19;
  context.fillStyle = PALETTE.feedPanel;
  context.fillRect(x, y, width, height);
  context.strokeStyle = PALETTE.feedEdge;
  context.lineWidth = 1.5;
  context.strokeRect(x, y, width, height);
  context.font = `800 12px ${FONT}`;
  context.fillStyle = PALETTE.gold;
  context.textAlign = 'left';
  context.fillText('MATCH FEED', x + 12, y + 20);
  context.font = `600 12px ${FONT}`;
  for (let index = 0; index < lines.length; index += 1) {
    context.fillStyle = index === 0 ? PALETTE.text : PALETTE.muted;
    context.fillText(lines[index], x + 12, y + 42 + index * 19);
  }
}
