import type { Item, Kind, Plan } from '../engine'
import { bookPsalm } from './rule'
export const names: Record<Kind, string> = {
  father: 'Отче наш',
  doors: 'Милосердия двери',
  hail: 'Богородице Дево',
  spiritual: 'За духовного отца',
  hymn: 'Песнопение десятка',
  petition: 'Прошение десятка',
  closing: 'Заключительная молитва',
  psalm: 'Сердце чисто',
  worthy: 'Достойно есть',
}
export function label(item: Item) {
  return typeof item === 'string' ? names[item] + (item === 'hail' ? ' × 10' : '') : item.title
}
export const psalm = bookPsalm
export const bookPlans: Plan[] = [
  {
    id: 'book-common',
    name: 'Сначала «Отче наш»',
    before: ['father', 'doors'],
    each: ['hail', 'father', 'doors', 'spiritual', 'hymn', 'petition'],
    after: ['closing'],
    exceptions: {},
  },
  {
    id: 'book-hymn',
    name: 'Сначала песнопение и прошение',
    before: ['father', 'doors'],
    each: ['hail', 'hymn', 'petition', 'father', 'doors', 'spiritual'],
    after: ['closing'],
    exceptions: {},
  },
]
export const isBook = (plan: Plan) => bookPlans.some((p) => p.id === plan.id)
export const presets: Plan[] = [
  ...bookPlans,
  {
    id: 'mp',
    name: 'С песнопениями',
    before: [],
    each: ['father', 'hail', 'hymn', 'doors', 'petition'],
    after: [],
    exceptions: { 3: ['father', 'hail', 'worthy', 'doors', 'petition'] },
  },
  {
    id: 'az',
    name: 'Порядок молитв «Азбуки веры»',
    before: [],
    each: ['father', 'hail', 'hymn', 'petition', 'doors'],
    after: [],
    exceptions: { 3: ['father', 'hail', 'worthy', 'petition', 'doors'] },
  },
  {
    id: 'kanavka',
    name: 'На Канавке',
    before: [],
    each: ['hail', 'father', 'doors'],
    after: [],
    exceptions: {},
  },
  {
    id: 'short',
    name: 'С краткими прошениями',
    before: ['father', 'doors'],
    each: ['hail', 'petition'],
    after: ['doors'],
    exceptions: { 12: ['hail', 'psalm', 'petition'] },
  },
  {
    id: 'extended',
    name: 'С молитвой за духовного отца в начале',
    before: ['father', 'doors', 'spiritual'],
    each: ['hail', 'hymn', 'petition'],
    after: [],
    exceptions: {},
  },
]
export const sources: Record<string, [string, string]> = {
  'book-common': ['Общие молитвы, затем песнопение и прошение', ''],
  'book-hymn': ['Песнопение и прошение, затем общие молитвы', ''],
  extended: [
    'По образцу вступления из сборника схиигумена Саввы. Молитвы и чтения из книги, без добавочных Евангелий сборника.',
    'https://azbyka.ru/otechnik/Savva_Ostapenko/polnoe-sobranie-propovedej-i-pouchenij-shiigumena-savvy/4',
  ],
  mp: [
    'Порядок первых пяти десятков издания Московской Патриархии 2015 года. Для остальных десятков повторена та же схема.',
    'https://rop.ru/d/3000/d/72-69279.pdf#page=3',
  ],
  az: [
    'По шагам молитвослова. В десятках 7–10, 13 и 15 чтения взяты из книги. В тринадцатом есть стихи псалма 50.',
    'https://azbyka.ru/molitvoslov/bogorodichnoe-pravilo.html',
  ],
  kanavka: [
    'По наставлению игумении Сергии',
    'https://nne.ru/news/gruppa-vynuzhdennyh-pereselentsev-iz-donbassa-sovershila-palomnichestvo-v-svyato-troitskij-serafimo-diveevskij-monastyr/',
  ],
  short: [
    'По описанию протоиерея Олега Кручинина',
    'https://gorlovka-eparhia.org/bogorodichnoe-pravilo-kogda-i-kak-ego-chitat/',
  ],
}
export const parts = [
  'Начало',
  'Первая молитва',
  'Вторая молитва',
  'Третья молитва',
  'Четвёртая молитва',
  'Пятая молитва',
  'Завершение',
]
export const ruleName = 'Богородичное правило'
export const fiveName = 'Пяточисленные молитвы'
export const decadeName = (i: number) => `Десяток ${i + 1} из 15`
export const sectionName = (part: number) =>
  part > 0 && part < 6 ? `Молитва ${part} из 5` : parts[part]
