import { ChoiceCardOption } from '../../shared/components/form/choice-cards/choice-cards.component';

/**
 * The year-end form's material choice, shared by that form and the template editor: three cards in
 * place of the two checkboxes the old form carried, writing exactly what those checkboxes held.
 */

/**
 * The three options of the material cards. Its own values, never in `form`: a choice is written
 * into the two checkbox controls the PDF reads (`realizedMaterial`), see `toMaterialFlags`.
 */
export const MATERIAL_FIRST_HALF = 'firstHalf';
export const MATERIAL_ALL = 'all';
export const MATERIAL_OWN_TEXT = 'ownText';

/** The material cards; the labels are translate keys. */
export const MATERIAL_CARDS: ChoiceCardOption[] = [
  { label: 'firstHalfOfMaterial', value: MATERIAL_FIRST_HALF },
  { label: 'allMaterial', value: MATERIAL_ALL },
  { label: 'yearForm.material.ownText', value: MATERIAL_OWN_TEXT },
];

/**
 * What the two checkboxes held for each material card. The labels were crossed in the old form:
 * `allMaterialCompleted` is the "first half" box and prints "Pierwsza połowa materiału",
 * `halfMaterialCompleted` the "all" box and prints "Cały materiał". The flags keep that meaning so
 * the PDF cannot tell the cards from the checkboxes.
 */
export const toMaterialFlags = (
  choice: string | null
): { allMaterialCompleted: boolean; halfMaterialCompleted: boolean } => {
  switch (choice) {
    case MATERIAL_FIRST_HALF:
      return { allMaterialCompleted: true, halfMaterialCompleted: false };
    case MATERIAL_ALL:
      return { allMaterialCompleted: false, halfMaterialCompleted: true };
    default:
      return { allMaterialCompleted: false, halfMaterialCompleted: false };
  }
};

/**
 * The option that shows the two checkboxes. Both ticked printed "Pierwsza połowa materiału", the
 * same as the first box alone (`realizedMaterial` tests it first), so that state shows first half.
 */
export const toMaterialChoice = (allMaterialCompleted: unknown, halfMaterialCompleted: unknown): string => {
  if (allMaterialCompleted) {
    return MATERIAL_FIRST_HALF;
  }

  return halfMaterialCompleted ? MATERIAL_ALL : MATERIAL_OWN_TEXT;
};
