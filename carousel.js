const scene = document.querySelector('.scene');
const ring = scene.querySelector('.ring');
const project = document.querySelector('.project');
const instruction = document.querySelector('.instruction');
const scratchInstructions = document.querySelector('.scratch-instructions');
const definitions = document.querySelector('.mask-definitions defs');
const numbers = Object.keys(cardArtwork).filter(key => /^\d+$/.test(key));
const step = 360 / numbers.length;
const svgNamespace = 'http://www.w3.org/2000/svg';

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

  const mask = document.createElementNS(svgNamespace, 'mask');
  mask.id = `scratch-${number}`;
  mask.setAttribute('maskUnits', 'objectBoundingBox');
  mask.setAttribute('maskContentUnits', 'objectBoundingBox');
  mask.setAttribute('x', '0');
  mask.setAttribute('y', '0');
  mask.setAttribute('width', '1');
  mask.setAttribute('height', '1');
  mask.innerHTML = '<rect width="1" height="1" fill="white"/><svg width="1" height="1" viewBox="0 0 211 299" preserveAspectRatio="none"></svg>';
  definitions.append(mask);

  const pair = slot.firstElementChild;
  pair.style.setProperty('--reveal', `url(#${mask.id})`);
  const button = pair.querySelector('button');
  button.addEventListener('click', event => {
    // Pointer clicks are handled by the gesture; keyboard clicks reach this button.
    if (event.detail === 0) selectCard(index);
  });
  return { pair, button, drawing: mask.lastElementChild };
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

function extendScratch(event) {
  const bounds = selection.pair.getBoundingClientRect();
  const x = ((event.clientX - bounds.left) * 211 / bounds.width).toFixed(2);
  const y = ((event.clientY - bounds.top) * 299 / bounds.height).toFixed(2);
  if (!gesture.path.hasAttribute('d')) {
    gesture.stroke = `M ${x} ${y} l .01 0`;
  } else {
    gesture.stroke += ` L ${x} ${y}`;
  }
  gesture.path.setAttribute('d', gesture.stroke);
}

scene.addEventListener('pointerdown', event => {
  if (gesture || event.button !== 0 || !event.isPrimary) return;
  const pair = event.target.closest('.pair');
  if (selection && pair !== selection.pair) return;

  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, angle, pair, dragging: false };
  scene.setPointerCapture(event.pointerId);
  if (!selection) return;

  const path = document.createElementNS(svgNamespace, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'black');
  path.setAttribute('stroke-width', '32');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  selection.drawing.append(path);
  gesture.path = path;
  extendScratch(event);
});

scene.addEventListener('pointermove', event => {
  if (event.pointerId !== gesture?.id) return;
  if (gesture.path) {
    const points = event.getCoalescedEvents?.();
    (points?.length ? points : [event]).forEach(extendScratch);
    return;
  }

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
  if (ended.path || selection) return;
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
