'use strict';
// Small line icons share the same 24-unit grid. They inherit the button color.
const iconShapes = {
  shield: 'M12 2.5 20 6v5q0 7-8 10.5Q4 18 4 11V6Z M8.5 11.5l2.5 2.5 5-5',
  help: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0 M9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14 M12 17h.1',
  chat: 'M5 4h14q2 0 2 2v10q0 2-2 2H10l-5 3v-3q-2 0-2-2V6q0-2 2-2Z M7.5 9h9 M7.5 13H13',
  report: 'M5 3h10l4 4v14H5Z M14 3v5h5 M9 17v-3 M12 17v-6 M15 17v-4',
  memory:
      'M14 4q3-2 5 1t0 5q4 4 0 7 0 4-4 4-3 0-3-3V6q0-2 2-2 M10 4Q7 2 5 5t0 5q-4 4 0 7 0 4 4 4 3 0 3-3 M5 10q3 0 3 3 M19 10q-3 0-3 3 M6 18l2-1 M18 18l-2-1',
  skill: 'M10 4l2.2 6L18 12l-5.8 2L10 20l-2.2-6L2 12l5.8-2Z M18 2v5 M15.5 4.5h5 M19 16v5 M16.5 18.5h5',
  other: 'M4 12h.4 M11.8 12h.4 M19.6 12h.4',
  copy: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2Z M15 5V4q0-1-2-1H5Q3 3 3 5v8q0 2 2 2',
  paste: 'M8 5H5v16h14V5h-3 M8 3h8v4H8Z M9 12h6 M9 16h4',
  folder: 'M2 6q0-2 2-2h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z M2 10h20',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
  inbox: 'M3 13l4-10h10l4 10v7H3Z M3 13h6q3 6 6 0h6',
  edit: 'M4 16 16 4q1.5-1.5 3 0l1 1q1.5 1.5 0 3L8 20l-5 1Z M14 6l4 4',
  expand: 'M4 10V4h6 M14 4h6v6 M20 14v6h-6 M10 20H4v-6',
  reset: 'M4 10a8.5 8.5 0 1 1 1 6 M4 4v6h6',
  close: 'M6 6l12 12 M6 18 18 6',
  play: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M10 8.5l5 3.5-5 3.5Z',
  lock: 'M5 10h14v11H5Z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  arrow: 'M3 12h18 M15 6l6 6-6 6'
};
function drawIcon(node) {
  const key = node.dataset.icon;
  const size = node.closest('#receiveDrop') ? 44 :
      node.closest('#drop')                 ? 28 :
      node.closest('.choice,.wide')         ? 18 :
                                              16;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 3 * size;
  canvas.style.height = canvas.style.width = size + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(size / 8, size / 8);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = getComputedStyle(node).color;
  ctx.lineWidth = key === 'other' ? 3 : 1.75;
  ctx.stroke(new Path2D(iconShapes[key]));
  node.setAttribute('aria-hidden', 'true');
  node.replaceChildren(canvas);
}
