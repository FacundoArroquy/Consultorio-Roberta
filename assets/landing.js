const stories = [
  { icon: '🥑', label: 'IDEA PARA HOY', title: 'Elegí alimentos que te den energía', text: 'Sumá color y variedad a tu plato.', tone: 'green' },
  { icon: '💧', label: 'HÁBITO SIMPLE', title: 'Tu hidratación también cuenta', text: 'Una pausa y un vaso de agua.', tone: 'blue' },
  { icon: '🌞', label: 'RECORDATORIO', title: 'Cada pequeño paso construye salud', text: 'La constancia vale más que la perfección.', tone: 'peach' },
];
const card = document.querySelector('#dynamicCard');
const art = document.querySelector('#dynamicArt');
const label = document.querySelector('#dynamicLabel');
const title = document.querySelector('#dynamicTitle');
const text = document.querySelector('#dynamicText');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let storyIndex = 0;
function updateStory() {
  if (!card || reduceMotion.matches) return;
  card.classList.add('is-changing');
  window.setTimeout(() => {
    storyIndex = (storyIndex + 1) % stories.length;
    const story = stories[storyIndex];
    art.className = `dynamic-card__art dynamic-card__art--${story.tone}`;
    art.querySelector('span').textContent = story.icon;
    label.textContent = story.label;
    title.textContent = story.title;
    text.textContent = story.text;
    card.classList.remove('is-changing');
  }, 420);
}
if (card && !reduceMotion.matches) window.setInterval(updateStory, 4200);
