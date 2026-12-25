import book from './edition.json'
import { common } from './rule'

type Reading = {
  id: string
  part: number
  title: string
  text: string
  beforeNote?: string
  note?: string
}

const chapter = book.five
export const fiveIntroduction = chapter.introduction

// Expansion of «Царю Небесный…», «Трисвятое…», including the small doxology.
// For the sources and placement of the rubric see docs/five.md.
const heavenlyKing =
  'Царю́ Небе́сный, Уте́шителю, Ду́ше и́стины, И́же везде́ сы́й и вся́ исполня́яй, Сокро́вище благи́х и жи́зни Пода́телю, прииди́ и всели́ся в ны́, и очи́сти ны́ от вся́кия скве́рны, и спаси́, Бла́же, ду́ши на́ша.'
const trisagion = 'Святы́й Бо́же, Святы́й Кре́пкий, Святы́й Безсме́ртный, поми́луй нас.'
const glory = 'Сла́ва Отцу́ и Сы́ну и Свято́му Ду́ху, и ны́не и при́сно и во ве́ки веко́в. Ами́нь.'

// Molitva2 supplies the doxology with accents. The list in the introduction
// uses the same words without accents. Keep the quoted sentence only once.
const doxology = chapter.doxology

function withBow(text: string) {
  const note = '(Поклон.)'
  return text.endsWith(note) ? { text: text.slice(0, -note.length).trimEnd(), note } : { text }
}

function sorrow(part: number, id: string, title: string): Reading[] {
  return [
    { id: `${id}-father`, part, title: 'Отче наш', text: `${common.father} ${doxology}.` },
    { id: `${id}-hail`, part, title: 'Богородице Дево, радуйся', text: common.hail },
    {
      id,
      part,
      title,
      beforeNote: part === 1 ? chapter.beforeFirst : undefined,
      ...withBow(chapter.sorrows[part - 1]),
    },
  ]
}

// After the fifth prayer Molitva5 continues directly with the ending.
const [
  merciful,
  earthlyTitle,
  earthly,
  heavenlyTitle,
  heavenly,
  unworthy,
  praise,
  image,
  beforeWorthy,
  worthy,
  thanksgiving,
] = chapter.ending

export { worthy }

export const five: Reading[] = [
  {
    id: 'glory-to-christ',
    part: 0,
    title: 'Слава Тебе, Христу Богу моему',
    beforeNote: chapter.heading,
    ...withBow(chapter.opening[0]),
  },
  {
    id: 'grant',
    part: 0,
    title: 'Сподоби, Господи',
    ...withBow(chapter.opening[1]),
  },
  {
    id: 'mercy',
    part: 0,
    title: 'Боже, милостив буди мне',
    ...withBow(chapter.opening[2]),
  },
  {
    id: 'penitence',
    part: 0,
    title: 'Молитва ко Господу Иисусу Христу',
    beforeNote: chapter.beforePrayer,
    text: chapter.prayer,
  },
  { id: 'heavenly-king', part: 0, title: 'Царю Небесный', text: heavenlyKing },
  {
    id: 'trisagion',
    part: 0,
    title: 'Трисвятое',
    beforeNote: '(Читается трижды, с крестным знамением и поясным поклоном.)',
    text: [trisagion, trisagion, trisagion].join('\n'),
  },
  { id: 'glory', part: 0, title: 'Слава Отцу и Сыну и Святому Духу', text: glory },
  ...sorrow(1, 'simeon', 'Пророчество Симеона'),
  ...sorrow(2, 'temple', 'Поиски Отрока Иисуса в Иерусалиме'),
  ...sorrow(3, 'arrest', 'Весть о взятии Христа под стражу'),
  ...sorrow(4, 'cross', 'Распятие Господа'),
  ...sorrow(5, 'tomb', 'Положение во гроб'),
  { id: 'merciful', part: 6, title: 'О Премилостивая Дево', text: merciful },
  { id: 'earthly', part: 6, title: earthlyTitle, text: earthly.replaceAll(' Ра́дуйся,', '\nРа́дуйся,') },
  {
    id: 'heavenly',
    part: 6,
    title: heavenlyTitle,
    text: heavenly.replaceAll(' Ра́дуйся,', '\nРа́дуйся,'),
  },
  { id: 'unworthy', part: 6, title: 'И мне, недостойному', text: unworthy },
  { id: 'praise', part: 6, title: 'От скверных устен моих', text: praise },
  { id: 'image', part: 6, title: 'Перед образом Богородицы', text: image },
  { id: 'worthy', part: 6, title: 'Достойно есть', beforeNote: beforeWorthy, text: worthy },
  { id: 'thanksgiving', part: 6, title: 'Благодарение', text: thanksgiving },
]
