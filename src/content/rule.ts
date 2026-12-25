import book from './edition.json'

// Extracted from the supplied edition by tools/book.py. See docs/prayers.md.
export const { introduction, openingNotice } = book
export const common = {
  father: book.father,
  doors: book.doors,
  hail: introduction[0],
  spiritual: book.spiritual,
  closing: book.closing,
}

export const decades = book.decades.map((d, index) => ({
  ...d,
  // Chapters 7 and 8 have no heading for this reading in the book.
  hymnTitle: d.hymnTitle || (index === 6 ? 'Чтение' : 'Молитва'),
}))

// The reference is in the introduction to the 13th decade. The verses
// themselves follow the troparion and are read on the same screen.
export const bookPsalm = decades[12].hymn.split('\n\n')[1]
