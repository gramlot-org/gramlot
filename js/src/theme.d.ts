export function watchTheme<T extends object>(element: Element, read: () => T, redraw: (values: T) => void): () => void;
