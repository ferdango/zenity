/** Las piezas con las que el chat arma una respuesta. */
import type { RichText } from './mock.ts'

export type ChatText = RichText | string

export type ChatBlock =
  | { type: 'p'; text: ChatText }
  | { type: 'list'; items: ChatText[] }
  | { type: 'table'; head: string[]; rows: string[][]; foot?: string[] }
  | { type: 'actions'; items: Array<{ label: string; to: string; icon: string }> }
