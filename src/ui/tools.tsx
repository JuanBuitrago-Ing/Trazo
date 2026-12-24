import type { Tool } from '../types'

export const TOOL_NAMES: Record<Tool, string> = {
  pluma: 'Pluma', boligrafo: 'Bolígrafo', lapiz: 'Lápiz', pincel: 'Pincel', acuarela: 'Acuarela',
  resaltador: 'Resaltador', balde: 'Balde de pintura', goma: 'Goma', formas: 'Formas', lazo: 'Lazo', texto: 'Texto',
}

/** Qué hace, en pocas palabras. Se ve un momento al elegirla. */
export const TOOL_HINTS: Record<Tool, string> = {
  pluma: 'aprieta para engrosar la línea', boligrafo: 'línea pareja, ideal para escribir', lapiz: 'para bocetos y sombras',
  pincel: 'trazos gruesos con punta fina', acuarela: 'pasa dos veces para oscurecer', resaltador: 'marca sin tapar',
  balde: 'toca un espacio y se pinta', goma: 'borra lo que toques', formas: 'arrastra para hacer la figura',
  lazo: 'encierra algo para moverlo', texto: 'toca donde quieras escribir',
}

/** Cada herramienta es el objeto real, parado en la bandeja, con la punta del color elegido. */
export function Instrument({ tool, color }: { tool: Tool; color: string }) {
  return (
    <svg viewBox="0 0 44 96" class="instrument" aria-hidden="true">
      {draw(tool, color)}
    </svg>
  )
}

function draw(tool: Tool, c: string) {
  switch (tool) {
    case 'pluma':
      return (
        <>
          <path d="M22 4L29 25Q29.500 32 27 36H17Q14.500 32 15 25Z" fill="#d9dfec" />
          <path d="M22 4L25 13H19Z" fill={c} />
          <path d="M22 13V26" stroke="#7d89a6" stroke-width="1.600" />
          <circle cx="22" cy="27" r="2" fill="#7d89a6" />
          <path d="M15 36H29L32 48V96H12V48Z" fill="#20294a" />
          <path d="M12 58H32V63H12Z" fill="#f7c948" />
          <path d="M16 48V96" stroke="#46527f" stroke-width="3" />
        </>
      )
    case 'boligrafo':
      return (
        <>
          <path d="M20.500 5H23.500L25 14H19Z" fill="#b8c1d6" />
          <path d="M19 14H25L31 34H13Z" fill={c} />
          <path d="M13 34H31V96H13Z" fill="#f4f7fc" />
          <path d="M20 34H24V96H20Z" fill={c} opacity=".85" />
          <path d="M13 34H16.500V96H13Z" fill="#d3dbea" />
        </>
      )
    case 'lapiz':
      return (
        <>
          <path d="M22 4L33 36H11Z" fill="#f1cf9f" />
          <path d="M22 4L26 15.500H18Z" fill={c} />
          <path d="M11 36Q14.500 31 18 36Q22 31 26 36Q29.500 31 33 36V96H11Z" fill="#ffb81f" />
          <path d="M18 36Q22 31 26 36V96H18Z" fill="#ffd267" />
          <path d="M26 36Q29.500 31 33 36V96H26Z" fill="#e59a08" />
        </>
      )
    case 'pincel':
      return (
        <>
          <path d="M23 2C25 14 32 20 31 32Q30 40 22 40Q14 40 13 32C12 21 20 15 23 2Z" fill={c} />
          <path d="M22 14C20 22 17 26 18 34" stroke="#fff" stroke-opacity=".4" stroke-width="2" fill="none" stroke-linecap="round" />
          <path d="M14 38H30V56H14Z" fill="#c3ccde" />
          <path d="M14 43H30M14 50H30" stroke="#8d99b5" stroke-width="1.600" />
          <path d="M14 56H30L28 96H16Z" fill="#d1462f" />
          <path d="M17 56H20L20 96H18Z" fill="#f08068" />
        </>
      )
    case 'acuarela':
      return (
        <>
          <path d="M8 34Q8 6 22 6T36 34Q36 41 22 41T8 34Z" fill={c} opacity=".45" />
          <path d="M12 34Q12 13 22 13T32 34Q32 38 22 38T12 34Z" fill={c} opacity=".75" />
          <path d="M11 38H33V56H11Z" fill="#e8c25a" />
          <path d="M11 44H33M11 50H33" stroke="#b58c1f" stroke-width="1.600" />
          <path d="M11 56H33L30 96H14Z" fill="#1f7a63" />
          <path d="M14.500 56H18L19 96H16.500Z" fill="#4eb092" />
        </>
      )
    case 'resaltador':
      return (
        <>
          <path d="M15 12L29 5V24H15Z" fill={c} />
          <path d="M13 24H31L34 40H10Z" fill="#3b4666" />
          <path d="M8 40H36V96H8Z" fill={c} />
          <path d="M8 40H13V96H8Z" fill="#fff" opacity=".45" />
          <path d="M8 62H36V84H8Z" fill="#fff" opacity=".8" />
        </>
      )
    case 'balde':
      return (
        <>
          <path d="M9 32C9 4 35 4 35 32" fill="none" stroke="#7d89a6" stroke-width="2.600" />
          <path d="M5 34H39L36 96H8Z" fill="#c3ccde" />
          <path d="M5 34H12L14 96H8Z" fill="#e4e9f3" />
          <ellipse cx="22" cy="34" rx="17" ry="6.500" fill="#8d99b5" />
          <ellipse cx="22" cy="34" rx="14.500" ry="5" fill={c} />
          <path d="M25 37H37.500V56Q37.500 61 34.700 61T32 56V52Q32 49 30 49T28 52V68Q28 72 26 72T24 68V38Z" fill={c} />
        </>
      )
    case 'goma':
      return (
        <>
          <path d="M8 22Q8 10 20 10H24Q36 10 36 22V44H8Z" fill="#ff9db0" />
          <path d="M12 22Q12 14 19 14" stroke="#ffd0d9" stroke-width="3" fill="none" stroke-linecap="round" />
          <path d="M6 42H38V96H6Z" fill="#2f55d4" />
          <path d="M6 52H38V60H6ZM6 68H38V76H6Z" fill="#fff" />
        </>
      )
    case 'formas':
      return (
        <>
          <path d="M6 14H38V96H6Z" fill="#8fd3e8" opacity=".9" />
          <path d="M38 22H30M38 30H33M38 38H30M38 46H33M38 54H30M38 62H33M38 70H30M38 78H33" stroke="#1c6b86" stroke-width="1.800" />
          <circle cx="17" cy="31" r="7" fill="var(--tray)" />
          <path d="M17 46L25 60H9Z" fill="var(--tray)" />
          <path d="M10 68H24V82H10Z" fill="var(--tray)" />
        </>
      )
    case 'lazo':
      return (
        <>
          <path d="M22 60C4 58 2 14 22 12S42 54 24 60C16 63 14 70 20 76S28 88 22 96" fill="none" stroke="#2f55d4" stroke-width="4.500" stroke-linecap="round" stroke-dasharray="9 7" />
        </>
      )
    case 'texto':
      return (
        <>
          <path d="M5 18H39V96H5Z" fill="#f4f7fc" />
          <path d="M5 18H39V24H5Z" fill={c} />
          <path d="M13 38V34H31V38M22 34V60M18 60H26" stroke="#20294a" stroke-width="3.400" fill="none" stroke-linecap="round" stroke-linejoin="round" />
        </>
      )
  }
}
