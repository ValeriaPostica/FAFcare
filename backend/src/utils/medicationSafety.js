const allergyCrossReactivity = [
  {
    allergens: ['penicillin'],
    medications: ['amoxicillin', 'ampicillin', 'augmentin', 'piperacillin'],
  },
  {
    allergens: ['nsaid', 'aspirin'],
    medications: ['ibuprofen', 'naproxen', 'diclofenac', 'ketorolac'],
  },
  {
    allergens: ['sulfa'],
    medications: ['sulfamethoxazole', 'trimethoprim-sulfamethoxazole'],
  },
  {
    allergens: ['cephalosporin'],
    medications: ['cephalexin', 'ceftriaxone'],
  },
];

const interactionPairs = [
  { first: 'ibuprofen', second: 'aspirin', severity: 'moderate' },
  { first: 'warfarin', second: 'aspirin', severity: 'high' },
  { first: 'warfarin', second: 'ibuprofen', severity: 'high' },
  { first: 'warfarin', second: 'naproxen', severity: 'high' },
  { first: 'lisinopril', second: 'spironolactone', severity: 'moderate' },
  { first: 'lisinopril', second: 'potassium', severity: 'moderate' },
  { first: 'sildenafil', second: 'nitroglycerin', severity: 'high' },
  { first: 'metformin', second: 'contrast dye', severity: 'moderate' },
  { first: 'ciprofloxacin', second: 'tizanidine', severity: 'high' },
];

const includesTerm = (text, term) => {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text);
};

const normalize = (value) => String(value || '').toLowerCase().trim();

export function checkMedicationSafety(medicationName, allergies, activeMedications = []) {
  const prescribed = normalize(medicationName);
  const allergyText = normalize(allergies);
  const warnings = [];

  if (allergyText) {
    for (const group of allergyCrossReactivity) {
      const matchingAllergen = group.allergens.find((allergen) => allergyText.includes(allergen));
      const matchingMedication = group.medications.find((medication) => includesTerm(prescribed, medication));
      if (matchingAllergen && matchingMedication) {
        warnings.push({
          type: 'allergy',
          severity: 'high',
          message: `${matchingMedication} may cross-react with the recorded ${matchingAllergen} allergy.`,
        });
      }
    }

    const compactMedication = prescribed.replace(/[^a-z0-9]/g, '');
    const recordedAllergens = allergyText
      .split(/[,;|/\n]+/)
      .flatMap((allergen) => allergen.split(/\s+/))
      .map((allergen) => allergen.replace(/[^a-z0-9]/g, ''))
      .filter((allergen) => allergen.length >= 4 && !['known', 'allergy', 'allergies', 'recorded'].includes(allergen));
    const directMatch = recordedAllergens.find((allergen) => (
      compactAllergiesMatch(compactMedication, allergen)
    ));
    if (directMatch) {
      warnings.push({
        type: 'allergy',
        severity: 'high',
        message: `The prescribed medication may match the patient's recorded allergy: ${directMatch}.`,
      });
    }
  }

  for (const activeMedication of activeMedications) {
    const activeName = normalize(activeMedication);
    for (const pair of interactionPairs) {
      const prescribedHasFirst = includesTerm(prescribed, pair.first);
      const prescribedHasSecond = includesTerm(prescribed, pair.second);
      const activeHasFirst = includesTerm(activeName, pair.first);
      const activeHasSecond = includesTerm(activeName, pair.second);
      if ((prescribedHasFirst && activeHasSecond) || (prescribedHasSecond && activeHasFirst)) {
        const prescribedTerm = prescribedHasFirst ? pair.first : pair.second;
        const activeTerm = activeHasSecond ? pair.second : pair.first;
        warnings.push({
          type: 'interaction',
          severity: pair.severity,
          message: `Potential interaction between the new ${prescribedTerm} prescription and active ${activeTerm} medication.`,
        });
      }
    }
  }

  return [...new Map(warnings.map((warning) => [`${warning.type}:${warning.message}`, warning])).values()];
}

function compactAllergiesMatch(compactMedication, allergen) {
  return compactMedication.includes(allergen) || allergen.includes(compactMedication);
}
