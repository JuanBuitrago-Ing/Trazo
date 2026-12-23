import type { JSX } from 'preact'

const P: Record<string, JSX.Element> = {
  atras: <path d="M15 5l-7 7 7 7" />,
  adelante: <path d="M9 5l7 7-7 7" />,
  mas: <path d="M12 5v14M5 12h14" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  deshacer: <path d="M8.500 5L4 9.500 8.500 14M4.500 9.500H14a5.500 5.500 0 010 11h-3" />,
  rehacer: <path d="M15.500 5L20 9.500 15.500 14M19.500 9.500H10a5.500 5.500 0 000 11h3" />,
  paginas: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
  papel: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />,
  imagen: <><path d="M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5" /><circle cx="15.500" cy="9" r="1.400" /></>,
  sticker: <path d="M20 12.500A8.500 8.500 0 1011.500 21c1-4 .5-8 8.500-8.500zM20 12.500c-1 4-4.500 7.500-8.500 8.500M9 9v.01M14.500 9v.01" />,
  compartir: <path d="M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8" />,
  pantalla: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  puntos: <path d="M5 12v.01M12 12v.01M19 12v.01" stroke-width="3" />,
  buscar: <><circle cx="11" cy="11" r="6.500" /><path d="M16 16l4.500 4.500" /></>,
  estrella: <path d="M12 3.500l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 17.100 6.700 20l1.100-6L3.400 9.800l6-.8z" />,
  basura: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  copiar: <path d="M8 8h12v12H8zM16 8V4H4v12h4" />,
  duplicar: <path d="M8 8h12v12H8zM16 8V4H4v12h4M14 11.500v5M11.500 14h5" />,
  editar: <path d="M4 20l1-4.500L16 4.500 19.500 8 8.500 19z" />,
  frente: <path d="M12 20V8M7.500 12.500L12 8l4.500 4.500M5 4h14" />,
  fondo: <path d="M12 4v12M7.500 11.500L12 16l4.500-4.500M5 20h14" />,
  rayo: <path d="M13 3L5 13.500h6L10 21l8-10.500h-6z" />,
  restaurar: <path d="M4 5v5h5M4.500 10A8 8 0 114 13.500" />,
  abrir: <path d="M12 4v11M8 11.500l4 4 4-4M5 15v5h14v-5" />,
  dedo: <path d="M9 12V5.500a1.500 1.500 0 013 0V11l5 1.200c1.300.3 2 1.200 1.800 2.500l-.8 5.800H11l-4.500-6c-.8-1.200.8-2.500 2-1.500z" />,
  linea: <path d="M5 19L19 5" />,
  flecha: <path d="M5 19L19 5M10 5h9v9" />,
  rect: <path d="M4 6h16v12H4z" />,
  elipse: <ellipse cx="12" cy="12" rx="8.500" ry="7" />,
  triangulo: <path d="M12 4.500L20.500 19h-17z" />,
  micro: <><path d="M9 5.500a3 3 0 016 0v6a3 3 0 01-6 0z" /><path d="M5.500 11a6.500 6.500 0 0013 0M12 17.500V21M8.500 21h7" /></>,
  tocar: <path d="M8 5l11 7-11 7z" />,
  pausa: <path d="M8 5v14M16 5v14" stroke-width="4" />,
  derecho: <path d="M3 5c3 1 5-2 8 0s6 0 10-1M3 13h18M3 19h12" />,
  capas: <path d="M12 3.500l9 5-9 5-9-5zM4 12.800l8 4.400 8-4.400M4 16.800l8 4.400 8-4.400" />,
  ojo: <><path d="M2.500 12C5 7.500 8.300 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-5.800 6.500-9.500 6.500S5 16.500 2.500 12z" /><circle cx="12" cy="12" r="2.800" /></>,
  ojoNo: <path d="M3 10c2.500 3.500 5.500 5 9 5s6.500-1.500 9-5M5.500 13l-2 2.500M12 15v3.500M18.500 13l2 2.500" />,
  unir: <path d="M12 3v11M8 10.500l4 4 4-4M3 14l9 5.500 9-5.500" />,
  pdf: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 17v-5h1.500a1.500 1.500 0 010 3H9" />,
  letra: <path d="M3 17c2-7 5-9 6-6s-3 6-3 3 5-1 6 0M14 19l3.500-10L21 19M15.200 16h4.600M13 5h7M17.500 2.500L20 5l-2.500 2.500" />,
  tarjetas: <path d="M7 8h13v11H7zM4 15V5h13M10.500 12h6M10.500 15h4" />,
  listo: <path d="M5 12.500l4.500 4.500L19 7" />,
}

export const Icon = ({ n, fill }: { n: string; fill?: boolean }) => (
  <svg class="icon" viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {P[n]}
  </svg>
)
