/**
 * Picks a picture (emoji) for a grocery or ingredient name so list rows can
 * show what the item looks like, e.g. "Fresh ginger (grated)" -> 🫚.
 *
 * Matching is keyword based on the name the AI returns, case-insensitive and
 * on whole words. Rules are checked top to bottom and the first match wins, so
 * more specific names must come before general ones ("sweet potato" before
 * "potato", "chilli" before "powder", "olive" before "oil"). Names in Telugu
 * or Hindi transliteration (aloo, allam, mirchi, ...) are included as well.
 */

const RULES: readonly (readonly [words: string, emoji: string])[] = [
  // Aromatics and vegetables
  ['ginger|adrak|allam', '🫚'],
  ['garlic|lehsun|lahsun|vellulli', '🧄'],
  ['broccoli|cauliflower|gobi', '🥦'],
  ['sweet ?potato(?:es)?|yams?', '🍠'],
  ['potato(?:es)?|aloo|ala', '🥔'],
  ['tomato(?:es)?|tamatar', '🍅'],
  ['onions?|shallots?|pyaz|spring onions?|scallions?', '🧅'],
  ['carrots?|gajar', '🥕'],
  ['corn|maize|sweet corn|makka', '🌽'],
  ['bell peppers?|green peppers?|capsicum|shimla mirch', '🫑'],
  ['green peas?|peas|green beans|matar', '🫛'],
  ['cucumbers?|kheera', '🥒'],
  ['eggplants?|aubergines?|brinjals?|baingan', '🍆'],
  ['mushrooms?', '🍄'],
  ['spinach|palak|lettuce|kale|cabbage|bok choy|greens', '🥬'],

  // Chilli, salt, oils and spices (chilli before spices so "chilli powder" is a chilli)
  ['chil(?:l)?i(?:es|s)?|chiles?|jalapenos?|mirchi|cayenne', '🌶️'],
  ['salt|namak', '🧂'],
  ['olives?', '🫒'],
  ['oil', '🫗'],
  [
    'black pepper|peppercorns?|pepper powder|spices?|masala|turmeric|haldi|cumin|jeera|cinnamon|cardamom|cloves?|paprika|oregano|seasonings?|mustard seeds?|fennel|bay leaf|bay leaves|nutmeg|coriander (?:seeds?|powder)|pepper|powder',
    '🧂',
  ],

  // Herbs (after spices so "coriander powder" stays a spice)
  ['coriander|cilantro|dhaniya|mint|pudina|basil|parsley|rosemary|thyme|dill|curry leaves?|karivepaku|herbs?', '🌿'],

  // Fruit
  ['lemons?|limes?|nimbu', '🍋'],
  ['apples?', '🍎'],
  ['bananas?', '🍌'],
  ['oranges?', '🍊'],
  ['mangos?|mangoes|aam', '🥭'],
  ['grapes?|raisins?', '🍇'],
  ['strawberr(?:y|ies)', '🍓'],
  ['blueberr(?:y|ies)|berr(?:y|ies)', '🫐'],
  ['pineapples?', '🍍'],
  ['coconuts?', '🥥'],
  ['avocados?', '🥑'],
  ['watermelons?', '🍉'],

  // Protein and dairy
  ['eggs?|anda', '🥚'],
  ['chicken', '🍗'],
  ['beef|mutton|lamb|pork|steaks?|goat|keema|mince|meat', '🥩'],
  ['fish|salmon|tuna|cod|tilapia|fillets?', '🐟'],
  ['shrimps?|prawns?', '🦐'],
  ['bacon|sausages?|ham', '🥓'],
  ['paneer|cheese|mozzarella|cheddar|parmesan|feta', '🧀'],
  ['butter|ghee', '🧈'],
  ['milk|cream|doodh', '🥛'],
  ['yog(?:h)?urt|curd|dahi|raita', '🥣'],
  ['beans?|lentils?|dal|chickpeas?|chana|chole|rajma|moong|lobia', '🫘'],

  // Grains and bakery
  ['rice|basmati|jasmine|chawal', '🍚'],
  ['bread|buns?|pav|toast|baguettes?', '🍞'],
  ['rotis?|chapat(?:i|is)|naans?|tortillas?|flatbreads?|wraps?|paratha(?:s)?', '🫓'],
  ['pasta|spaghetti|penne|macaroni|fettuccine|lasagne?', '🍝'],
  ['noodles?|ramen|vermicelli', '🍜'],
  ['flour|atta|maida|besan|semolina|sooji|rava|oats?|quinoa|millets?|barley|wheat|cornmeal|cereal', '🌾'],

  // Pantry
  ['honey', '🍯'],
  ['sugar|jaggery|gur', '🍬'],
  ['chocolate|cocoa', '🍫'],
  ['almonds?|cashews?|peanuts?|walnuts?|pistachios?|pecans?|hazelnuts?|nuts?|badam|kaju', '🥜'],
  ['sauces?|ketchup|mayo|mayonnaise|vinegar|pickles?|soy', '🥫'],
];

const COMPILED_RULES = RULES.map(([words, emoji]) => ({
  pattern: new RegExp(`\\b(?:${words})\\b`, 'i'),
  emoji,
}));

/** Returns the emoji for an ingredient or grocery name, or null when nothing matches. */
export function getIngredientEmoji(name: string): string | null {
  const text = name.trim();
  if (!text) return null;
  for (const rule of COMPILED_RULES) {
    if (rule.pattern.test(text)) return rule.emoji;
  }
  return null;
}
