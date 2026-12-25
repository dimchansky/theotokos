import * as prayers from './five'
import * as settings from './preferences.ru'
import * as ui from './reader.ru'
import * as plan from './ru'
import * as rule from './rule'

// Each bundled language supplies its own UI, plans and readings.
// Saved sequences reference stable IDs, never translated labels.
const russian = { lang: 'ru', ...prayers, ...rule, ...ui, ...settings, ...plan }
export type Edition = typeof russian
export const edition: Edition = russian
export const {
  lang,
  common,
  introduction,
  openingNotice,
  fiveIntroduction,
  worthy,
  bookPlans,
  isBook,
  decades,
  five,
  reader,
  screens,
  decadeName,
  fiveName,
  label,
  names,
  parts,
  presets,
  preferences,
  psalm,
  ruleName,
  sectionName,
  sources,
} = edition
