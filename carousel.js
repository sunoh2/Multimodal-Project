const scene = document.querySelector('.scene');
const ring = scene.querySelector('.ring');
const project = document.querySelector('.project');
const instruction = document.querySelector('.instruction');
const scratchInstructions = document.querySelector('.scratch-instructions');
const numbers = Object.keys(cardArtwork).filter(key => /^\d+$/.test(key));
const step = 360 / numbers.length;

const cards = numbers.map((number, index) => {
  const slot = document.createElement('div');
  slot.className = 'slot';
  slot.style.setProperty('--slot-angle', `${index * step}deg`);
  slot.innerHTML = `
    <article class="pair" data-card="${number}" tabindex="-1" aria-label="Card ${number}" aria-describedby="scratch-instruction">
      <div class="face inner" aria-hidden="true">${cardArtwork[number + '.1']}</div>
      <div class="face surface">${cardArtwork[number]}</div>
      <button type="button" class="open-card" aria-label="Select card ${number}" hidden></button>
    </article>`;
  ring.append(slot);

  const pair = slot.firstElementChild;
  const button = pair.querySelector('button');
  button.addEventListener('click', event => {
    // Pointer clicks are handled by the gesture; keyboard clicks reach this button.
    if (event.detail === 0) selectCard(index);
  });
  return { pair, button, surface: pair.querySelector('.surface img') };
});

let angle = 0;
let centerIndex = 0;
let selection = null;
let gesture = null;
let backgroundPress = false;
cards[0].button.hidden = false;

function rotate(value) {
  angle = value;
  ring.style.setProperty('--angle', `${angle}deg`);
}

function snap(value) {
  const position = Math.round(value / step);
  centerIndex = ((-position % cards.length) + cards.length) % cards.length;
  rotate(position * step);
  cards.forEach(({ button }, index) => { button.hidden = index !== centerIndex; });
}

function selectCard(index) {
  if (selection || index !== centerIndex || gesture) return;
  selection = cards[index];
  selection.button.hidden = true;
  selection.pair.classList.add('open');
  selection.pair.querySelector('.inner').removeAttribute('aria-hidden');
  scene.classList.add('selected');
  instruction.hidden = true;
  scratchInstructions.hidden = false;
  selection.pair.focus({ preventScroll: true });
}

function closeCard() {
  if (!selection) return;
  gesture = null;
  selection.pair.classList.remove('open');
  selection.pair.querySelector('.inner').setAttribute('aria-hidden', 'true');
  selection.button.hidden = false;
  selection.button.focus({ preventScroll: true });
  selection = null;
  scene.classList.remove('selected');
  instruction.hidden = false;
  scratchInstructions.hidden = true;
}

function startScratch(card) {
  if (card.drawing) return card.drawing;
  if (!card.surface.naturalWidth) return null;

  const canvas = document.createElement('canvas');
  canvas.width = card.surface.naturalWidth;
  canvas.height = card.surface.naturalHeight;
  canvas.setAttribute('aria-hidden', 'true');
  const drawing = canvas.getContext('2d');
  if (!drawing) return null;
  drawing.fillStyle = '#fff';
  drawing.fillRect(0, 0, canvas.width, canvas.height);
  drawing.drawImage(card.surface, 0, 0);
  drawing.scale(canvas.width / 211, canvas.height / 299);
  drawing.globalCompositeOperation = 'destination-out';
  drawing.lineWidth = 32;
  drawing.lineCap = 'round';
  card.surface.after(canvas);
  card.surface.parentElement.classList.add('scratched');
  card.drawing = drawing;
  return drawing;
}

function extendScratch(event) {
  const bounds = selection.pair.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * 211 / bounds.width;
  const y = (event.clientY - bounds.top) * 299 / bounds.height;
  const { drawing, lastPoint } = gesture;
  drawing.beginPath();
  if (lastPoint) {
    drawing.moveTo(lastPoint.x, lastPoint.y);
    drawing.lineTo(x, y);
    drawing.stroke();
  } else {
    drawing.arc(x, y, 16, 0, 2 * Math.PI);
    drawing.fill();
  }
  gesture.lastPoint = { x, y };
}

scene.addEventListener('pointerdown', event => {
  if (gesture || event.button !== 0 || !event.isPrimary) return;
  const pair = event.target.closest('.pair');
  if (selection && pair !== selection.pair) return;

  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, angle, pair, dragging: false };
  scene.setPointerCapture(event.pointerId);
  if (!selection) return;

  gesture.drawing = startScratch(selection);
  if (gesture.drawing) extendScratch(event);
});

scene.addEventListener('pointermove', event => {
  if (event.pointerId !== gesture?.id) return;
  if (gesture.drawing) {
    const points = event.getCoalescedEvents?.();
    (points?.length ? points : [event]).forEach(extendScratch);
    return;
  }
  if (selection) return;

  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  if (!gesture.dragging && (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy))) return;
  gesture.dragging = true;
  scene.classList.add('dragging');
  const pixelsPerCard = Math.min(180, scene.clientWidth * 0.36);
  rotate(gesture.angle + dx * step / pixelsPerCard);
});

function endGesture(event) {
  if (event.pointerId !== gesture?.id) return;
  const ended = gesture;
  gesture = null;
  if (selection) return;
  if (ended.dragging) {
    scene.classList.remove('dragging');
    snap(angle);
  } else if (event.type === 'pointerup' && Math.hypot(event.clientX - ended.x, event.clientY - ended.y) < 7 &&
      ended.pair === cards[centerIndex].pair) {
    selectCard(centerIndex);
  }
}

scene.addEventListener('pointerup', endGesture);
scene.addEventListener('pointercancel', endGesture);
scene.addEventListener('lostpointercapture', endGesture);
// Prevent Safari from scrolling the page during a one-finger scratch.
document.addEventListener('touchmove', event => {
  if (selection && event.touches.length === 1 && event.cancelable) event.preventDefault();
}, { passive: false });
project.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  backgroundPress = Boolean(selection && !event.target.closest('.pair'));
}, { capture: true });
project.addEventListener('click', event => {
  if (backgroundPress && !event.target.closest('.pair')) closeCard();
  backgroundPress = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeCard();
  if (selection || gesture || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  snap(angle + (event.key === 'ArrowLeft' ? step : -step));
  cards[centerIndex].button.focus({ preventScroll: true });
});
