import type { Item, Kind, Plan } from '../engine'
export const names: Record<Kind, string> = {
  father: 'Отче наш',
  doors: 'Милосердия двери',
  hail: 'Богородице Дево',
  spiritual: 'За духовного отца',
  hymn: 'Песнопение десятка',
  petition: 'Прошение десятка',
  closing: 'Заключительная молитва',
  psalm: 'Сердце чисто',
}
export function label(item: Item) {
  return typeof item === 'string' ? names[item] + (item === 'hail' ? ' × 10' : '') : item.title
}
export const psalm =
  'Се́рдце чи́сто сози́жди во мне, Бо́же, и дух прав обнови́ во утро́бе мое́й. Не отве́ржи мене́ от лица́ Твоего́ и Ду́ха Твоего́ Свята́го не отыми́ от мене́.'
export const presets: Plan[] = [
  {
    id: 'mp',
    name: 'С песнопениями',
    before: [],
    each: ['father', 'hail', 'hymn', 'doors', 'petition'],
    after: [],
    exceptions: {},
  },
  {
    id: 'az',
    name: 'По молитвослову «Азбуки веры»',
    before: [],
    each: ['father', 'hail', 'hymn', 'petition', 'doors'],
    after: [],
    exceptions: {},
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
]
export const sources: Record<string, [string, string]> = {
  mp: [
    'По образцу первых десятков издания Московской Патриархии 2015 года',
    'https://rop.ru/d/3000/d/72-69279.pdf#page=3',
  ],
  az: ['По схеме пошагового молитвослова', 'https://azbyka.ru/molitvoslov/bogorodichnoe-pravilo.html'],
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
