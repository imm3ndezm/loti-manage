// Animaciones sutiles: solo opacidad y posición, 200 ms como máximo.
const transition = { duration: 0.18, ease: "easeOut" };

// "transition" va dentro de cada estado, no como prop: Headless UI usa una prop con el mismo nombre.
const variant = (hidden, visible) => ({
    initial: hidden,
    animate: { ...visible, transition },
    exit: { ...hidden, transition },
});

export const fade = variant({ opacity: 0 }, { opacity: 1 });
export const rise = variant({ opacity: 0, y: 8 }, { opacity: 1, y: 0 });
export const slideUp = variant({ y: "100%" }, { y: 0 });
