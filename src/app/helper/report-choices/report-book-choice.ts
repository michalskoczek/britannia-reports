import { ChoiceCardOption } from '../../shared/components/form/choice-cards/choice-cards.component';

/**
 * The book choice shared by the semester and the year-end form: three cards in place of the radio
 * group both forms carried, writing exactly what that group left in `ownEducationMaterial`.
 *
 * The two values the radios bound. The third radio (own training materials) bound no `value`, so
 * the group left the control `null`; `bookMaterialValue` returns the same.
 */
export const BOOK_FROM_LIST = '1';
export const OWN_BOOK_TITLE = '2';

/**
 * The values of the three cards. They are the cards' own and never reach a form: a choice is turned
 * into the value the old radio group left in `ownEducationMaterial` (`bookMaterialValue`).
 */
export const BOOK_CARD_LIST = 'list';
export const BOOK_CARD_TITLE = 'title';
export const BOOK_CARD_OWN = 'own';

/** The three book cards, in the old radio order. */
export const BOOK_CARDS: ChoiceCardOption[] = [
  { label: 'Podręcznik z listy', hint: 'semesterForm.book.listHint', value: BOOK_CARD_LIST },
  { label: 'Wpisz tytuł i wydawnictwo', hint: 'semesterForm.book.titleHint', value: BOOK_CARD_TITLE },
  { label: 'Własne materiały szkoleniowe', hint: 'semesterForm.book.ownHint', value: BOOK_CARD_OWN },
];

/**
 * The card that shows `ownEducationMaterial`, so a template apply or a form write shows the right
 * one. The own-materials radio left `null`, a template stores it as `null` (or `true` in older
 * documents, which the semester's `toControl` turns into `undefined`); `false` is the untouched form.
 */
export const toBookCard = (value: unknown): string | null => {
  switch (value) {
    case BOOK_FROM_LIST:
      return BOOK_CARD_LIST;
    case OWN_BOOK_TITLE:
      return BOOK_CARD_TITLE;
    case null:
    case undefined:
    case true:
      return BOOK_CARD_OWN;
    default:
      return null;
  }
};

/** What the radio group left in `ownEducationMaterial` for a card: `'1'`, `'2'`, or `null`. */
export const bookMaterialValue = (card: string): typeof BOOK_FROM_LIST | typeof OWN_BOOK_TITLE | null => {
  switch (card) {
    case BOOK_CARD_LIST:
      return BOOK_FROM_LIST;
    case BOOK_CARD_TITLE:
      return OWN_BOOK_TITLE;
    default:
      return null;
  }
};
