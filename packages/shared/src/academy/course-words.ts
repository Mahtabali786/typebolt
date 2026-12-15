/**
 * Words and passages for the Typing Academy course. The word bank leans on short, common
 * words so that even the first rows have plenty of real words to type; drills filter it by
 * the keys a lesson has taught. Every passage is original text.
 */

// prettier-ignore
export const COURSE_WORD_BANK: readonly string[] = [
  // Home row (a s d f g h j k l ;)
  "a", "as", "ad", "ah", "add", "ads", "ask", "asks", "dad", "dads", "sad", "lad", "lads",
  "fad", "had", "has", "gas", "hag", "jag", "lag", "sag", "all", "fall", "falls", "hall",
  "halls", "gall", "flag", "flags", "flask", "flasks", "glad", "glass", "lass", "salad",
  "salads", "shall", "half", "dash", "flash", "slash", "lash", "gash", "sash", "ash", "ask",
  "alas", "gala", "galas", "salsa", "alfalfa", "lash", "slag", "shag", "hash", "dahl",
  "skald", "flak", "khaki", "kale", "ha", "la", "fa", "ja",
  // Home row + e i r u
  "he", "she", "her", "hers", "if", "is", "his", "hid", "hide", "ride", "rides", "side",
  "sides", "said", "sea", "seas", "see", "seed", "seeds", "feed", "feel", "feels", "fee",
  "free", "fire", "fires", "hire", "desk", "disk", "dish", "fish", "fresh", "dress", "red",
  "read", "reads", "real", "deal", "heal", "head", "heads", "lead", "leads", "leaf", "lake",
  "like", "likes", "life", "file", "files", "field", "fields", "shield", "user", "users",
  "rule", "rules", "sure", "use", "used", "uses", "us", "rush", "fuel", "dusk", "husk",
  "jar", "far", "car", "air", "fair", "hair", "hear", "here", "idea", "ideas", "aside",
  "raise", "rise", "rises", "rid", "rug", "hug", "jug", "dug", "rugs", "fur", "surf",
  "skill", "skills", "kid", "kids", "lid", "slid", "slide", "drill", "drills", "grill",
  "ridge", "judge", "sugar", "shirt", "shark", "dark", "hard", "lard", "lark", "jerk",
  "silk", "milk", "kiss", "miss", "ill", "fill", "hill", "kill", "sill", "drag", "grid",
  "gear", "dear", "ear", "eagle", "large", "urge", "surge", "grade", "fridge", "guide",
  // + t y w o q p
  "the", "to", "too", "two", "of", "off", "for", "or", "out", "our", "you", "your", "yes",
  "yet", "it", "its", "at", "that", "this", "they", "their", "there", "these", "those",
  "what", "who", "how", "why", "with", "word", "words", "work", "works", "world", "write",
  "type", "types", "typed", "typist", "top", "stop", "step", "steps", "post", "port",
  "sport", "story", "stories", "today", "data", "date", "test", "tests", "keep", "kept",
  "put", "pot", "pit", "tip", "tips", "tray", "try", "tree", "trees", "street", "water",
  "power", "paper", "people", "photo", "quiet", "quite", "quick", "quit", "equal", "quote",
  "query", "aqua", "opera", "page", "pages", "play", "plays", "plate", "pride",
  "proof", "path", "paths", "toy", "toys", "joy", "say", "day", "days", "way", "ways",
  "away", "lay", "dry", "fly", "sky", "spy", "key", "keys", "eye", "ear", "her", "row",
  "rows", "slow", "flow", "grow", "show", "shows", "know", "low", "law", "saw", "few",
  "new", "now", "how", "own", "town", "down", "word", "world", "would", "wood", "good",
  "food", "door", "floor", "pool", "tool", "tools", "fold", "gold", "hold", "told", "old",
  "light", "right", "eight", "tight", "fight", "hope", "rope", "wire", "wise", "were",
  "where", "white", "while", "quiet", "poet", "port", "pour", "trip", "trips", "dream",
  // + bottom row and the rest
  "can", "come", "came", "make", "made", "many", "more", "most", "much", "must", "my",
  "name", "names", "next", "night", "no", "not", "note", "number", "numbers", "on", "one",
  "once", "only", "open", "over", "move", "moves", "man", "men", "mind", "time", "times",
  "an", "and", "any", "be", "been", "best", "better", "big", "both", "box", "boxes", "by",
  "back", "bank", "band", "black", "blue", "bus", "but", "buy", "call", "calm", "cash",
  "clean", "clear", "climb", "code", "cold", "color", "comma", "count", "cover", "cup",
  "even", "ever", "every", "exam", "exact", "example", "extra", "fix", "fox", "gem",
  "given", "have", "home", "however", "in", "into", "just", "jump", "lemon", "line",
  "lines", "long", "make", "map", "maze", "mix", "mixed", "never", "nice", "novel",
  "ocean", "pen", "pencil", "plan", "plant", "rhythm", "river", "screen", "seven", "since",
  "small", "smile", "some", "song", "space", "speed", "spend", "steady", "study", "then",
  "think", "very", "voice", "vote", "wave", "when", "which", "win", "zero", "zone", "zoom",
  "amaze", "blaze", "cozy", "lazy", "size", "prize", "zebra", "buzz", "jazz", "fizz",
  "verb", "van", "vivid", "move", "seven", "eleven", "brave", "cave", "civic", "cabin",
  "bench", "beach", "banner", "member", "number", "summer", "common", "button", "bottom",
];

/** Short original sentences, all lowercase so early levels can type them. */
export const COURSE_SENTENCES: readonly string[] = [
  "keep your fingers light and let them find home again",
  "a steady rhythm is faster than a rush of keys",
  "look at the screen and trust your fingers",
  "every key has one finger and every finger has a home",
  "small daily practice builds a skill that lasts",
  "the quiet river runs past the old stone mill",
  "she typed the whole letter without looking down",
  "fix the mistake and then keep moving forward",
  "your hands rest on the home row between words",
  "speed grows by itself once the reaches feel easy",
];

/** Original real-world passages for the full-keyboard and speed levels. */
export const COURSE_PASSAGES: readonly string[] = [
  "Thank you for your message. I have moved our meeting to Thursday at 10:30, in room 4. Please bring the draft report, and let me know if the new time does not work for you.",
  "The library opens at 9 a.m. on weekdays and at noon on Sundays. Books can be borrowed for 21 days. If you need one for longer, you can renew it online, unless another reader has reserved it.",
  "Our order arrived on Monday: 12 chairs, 3 tables and 2 lamps. One lamp was cracked, so we sent it back with a short note. A replacement is due next week, along with a refund for the delivery fee.",
  "Good habits make fast typing possible. Sit up straight, keep your wrists level and let your fingers return to the home row after every reach. Accuracy comes first; speed follows when the movements feel natural.",
  "The train left the station just after 6 p.m. Outside, the fields turned gold, then grey. Most passengers read or slept, but a small boy near the window counted every bridge they crossed: 14 in all.",
  "Before you send an email, read it once more. Check the names, the dates and any numbers. A short, clear message with one question is far more likely to get a quick reply than a long one with five.",
  "Water the plants twice a week in summer and once a week in winter. Too much water is worse than too little: if the soil still feels damp an inch below the surface, wait another day.",
  "The museum's new hall shows tools from 300 years of printing. Visitors can set a line of metal type by hand, ink it, and press a small card to take home. It takes about 15 minutes, and it is surprisingly calming.",
];
