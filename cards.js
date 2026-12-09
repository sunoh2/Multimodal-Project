const cardArtwork = Object.fromEntries(
  Array.from({ length: 7 }, (_, index) => index + 1).flatMap(number => [
    [number, `<img src="cards/${number}.png" width="211" height="299" alt="Card ${number} surface" draggable="false">`],
    [`${number}.1`, `<img src="cards/${number}.1.png" width="211" height="299" alt="Card ${number} inner artwork" draggable="false">`],
  ]),
);
