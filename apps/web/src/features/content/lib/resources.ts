import {
  adminCourseSchema,
  adminExamSchema,
  adminLanguageSchema,
  adminLessonSchema,
  adminPassageSchema,
  adminWordSetSchema,
  COURSE_CATEGORIES,
  DIFFICULTIES,
  EXAM_ERROR_MODES,
  EXAM_SPEED_BASES,
  EXERCISE_TYPES,
  LESSON_KINDS,
  PASSAGE_KINDS,
  TEXT_DIRECTIONS,
  type ContentResource,
} from "@typinglab/shared";
import type { z } from "zod";

/**
 * The admin content manager is driven by these definitions: each resource lists its form
 * fields, how to read an item and how to build a request body. Components only render
 * them; all validation is the server's (shared Zod schemas), shown next to each field.
 */

export type FieldKind = "text" | "textarea" | "number" | "boolean" | "select" | "lines" | "json";
/** Options loaded from other content. */
export type OptionSource = "languages" | "courses" | "passages";

export interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  options?: readonly string[];
  optionsFrom?: OptionSource;
  /** Empty means null (number, text and select fields). */
  nullable?: boolean;
  /** Fixed once created (natural keys). */
  createOnly?: boolean;
  hint?: string;
}

export interface ResourceDef {
  id: ContentResource;
  label: string;
  singular: string;
  /** Languages are a plain list keyed by code; everything else is paginated by id. */
  paged: boolean;
  schema: z.ZodType<Record<string, unknown>>;
  key: (item: Record<string, unknown>) => string;
  title: (item: Record<string, unknown>) => string;
  subtitle: (item: Record<string, unknown>) => string;
  fields: readonly FieldDef[];
  /** Values for a new item. */
  blank: Record<string, unknown>;
}

const str = (value: unknown) => (typeof value === "string" ? value : "");
const LANGUAGE: FieldDef = {
  name: "languageCode",
  label: "Language",
  kind: "select",
  optionsFrom: "languages",
};
const DIFFICULTY: FieldDef = {
  name: "difficulty",
  label: "Difficulty",
  kind: "select",
  options: DIFFICULTIES,
};
const SLUG: FieldDef = {
  name: "slug",
  label: "Slug",
  kind: "text",
  hint: "Lowercase letters, digits and dashes; used in URLs.",
};

const EXERCISES_HINT =
  'A JSON array, in playing order. Each item: { "title", "type", "config", "passageId"? }. ' +
  'config.source is "keys" (keys, wordCount), "words" (wordSet, wordCount, punctuation, numbers, capitalization), ' +
  '"passage" (set passageId), "text" (text), "course" (lesson, stage: a touch-typing course stage) or "setup" (setup). Optional: stopOnError, noBackspace, ' +
  `timeLimitSeconds, targetWpm, targetAccuracy. Types: ${EXERCISE_TYPES.join(", ")}.`;

export const RESOURCES: readonly ResourceDef[] = [
  {
    id: "courses",
    label: "Courses",
    singular: "course",
    paged: true,
    schema: adminCourseSchema,
    key: (item) => str(item.id),
    title: (item) => str(item.title),
    subtitle: (item) =>
      `${str(item.slug)} · ${str(item.level).toLowerCase()} · ${String(item.lessonCount)} lessons${item.isPublished ? "" : " · draft"}`,
    fields: [
      SLUG,
      { name: "title", label: "Title", kind: "text" },
      { name: "description", label: "Description", kind: "textarea" },
      { name: "category", label: "Category", kind: "select", options: COURSE_CATEGORIES },
      { name: "level", label: "Level", kind: "select", options: DIFFICULTIES },
      LANGUAGE,
      { name: "position", label: "Position", kind: "number" },
      { name: "isPublished", label: "Published", kind: "boolean" },
    ],
    blank: {
      category: "TOUCH_TYPING",
      level: "BEGINNER",
      languageCode: "en",
      position: 100,
      isPublished: false,
    },
  },
  {
    id: "lessons",
    label: "Lessons",
    singular: "lesson",
    paged: true,
    schema: adminLessonSchema,
    key: (item) => str(item.id),
    title: (item) => str(item.title),
    subtitle: (item) =>
      `${String(item.unit)}.${String(item.position)} · ${str(item.slug)}${item.isPublished ? "" : " · draft"}`,
    fields: [
      { name: "courseId", label: "Course", kind: "select", optionsFrom: "courses" },
      SLUG,
      { name: "title", label: "Title", kind: "text" },
      { name: "description", label: "Description", kind: "text", nullable: true },
      { name: "unit", label: "Unit", kind: "number" },
      { name: "position", label: "Position in unit", kind: "number" },
      { name: "kind", label: "Kind", kind: "select", options: LESSON_KINDS },
      {
        name: "instructions",
        label: "Instructions",
        kind: "textarea",
        hint: "Plain text. Separate paragraphs with a blank line.",
      },
      { name: "tips", label: "Tips", kind: "lines", hint: "One tip per line." },
      { name: "newKeys", label: "New keys", kind: "lines", hint: "One key per line." },
      { name: "focusKeys", label: "Focus keys", kind: "lines", hint: "One key per line." },
      { name: "targetWpm", label: "Target wpm", kind: "number", nullable: true },
      { name: "targetAccuracy", label: "Target accuracy (%)", kind: "number", nullable: true },
      { name: "timeLimitSeconds", label: "Time limit (seconds)", kind: "number", nullable: true },
      { name: "isPublished", label: "Published", kind: "boolean" },
      { name: "exercises", label: "Exercises", kind: "json", hint: EXERCISES_HINT },
    ],
    blank: {
      unit: 1,
      position: 1,
      kind: "LESSON",
      instructions: "",
      tips: [],
      newKeys: [],
      focusKeys: [],
      targetAccuracy: 92,
      isPublished: false,
      exercises: [
        {
          title: "Exercise 1",
          type: "WORDS",
          config: { source: "words", wordSet: "english-200", wordCount: 30 },
        },
      ],
    },
  },
  {
    id: "passages",
    label: "Passages",
    singular: "passage",
    paged: true,
    schema: adminPassageSchema,
    key: (item) => str(item.id),
    title: (item) => str(item.title) || str(item.content).slice(0, 60),
    subtitle: (item) =>
      `${str(item.kind).toLowerCase()} · ${str(item.languageCode)} · ${String(str(item.content).length)} characters${item.isActive ? "" : " · inactive"}`,
    fields: [
      { ...SLUG, nullable: true, hint: "Optional stable reference." },
      { name: "title", label: "Title", kind: "text", nullable: true },
      { name: "kind", label: "Kind", kind: "select", options: PASSAGE_KINDS },
      LANGUAGE,
      DIFFICULTY,
      {
        name: "content",
        label: "Text",
        kind: "textarea",
        hint: "Line breaks are kept (code, records, transcripts). At most 5000 characters.",
      },
      { name: "attribution", label: "Attribution", kind: "text", nullable: true },
      { name: "codeLanguage", label: "Code language", kind: "text", nullable: true },
      { name: "isActive", label: "Active", kind: "boolean" },
    ],
    blank: { kind: "PARAGRAPH", languageCode: "en", difficulty: "INTERMEDIATE", isActive: true },
  },
  {
    id: "word-sets",
    label: "Word sets",
    singular: "word set",
    paged: true,
    schema: adminWordSetSchema,
    key: (item) => str(item.id),
    title: (item) => str(item.name),
    subtitle: (item) =>
      `${str(item.slug)} · ${str(item.languageCode)} · ${String(Array.isArray(item.words) ? item.words.length : 0)} words`,
    fields: [
      SLUG,
      { name: "name", label: "Name", kind: "text" },
      LANGUAGE,
      DIFFICULTY,
      {
        name: "words",
        label: "Words",
        kind: "lines",
        hint: "One word per line; duplicates are removed.",
      },
      { name: "isActive", label: "Active", kind: "boolean" },
    ],
    blank: { languageCode: "en", difficulty: "BEGINNER", words: [], isActive: true },
  },
  {
    id: "exams",
    label: "Exams",
    singular: "exam template",
    paged: true,
    schema: adminExamSchema,
    key: (item) => str(item.id),
    title: (item) => str(item.title),
    subtitle: (item) =>
      `${str(item.slug)} · ${String(item.durationSeconds)} s · ${String(item.attemptCount)} sittings${item.isPublished ? "" : " · draft"}`,
    fields: [
      SLUG,
      { name: "title", label: "Title", kind: "text" },
      { name: "description", label: "Description", kind: "textarea" },
      LANGUAGE,
      DIFFICULTY,
      { name: "durationSeconds", label: "Duration (seconds)", kind: "number", hint: "30 to 3600." },
      {
        name: "passageId",
        label: "Fixed passage",
        kind: "select",
        optionsFrom: "passages",
        nullable: true,
        hint: "Either a fixed passage or a passage kind.",
      },
      {
        name: "passageKind",
        label: "Random passage of kind",
        kind: "select",
        options: PASSAGE_KINDS,
        nullable: true,
      },
      { name: "minWpm", label: "Minimum wpm", kind: "number", nullable: true },
      { name: "speedBasis", label: "Speed basis", kind: "select", options: EXAM_SPEED_BASES },
      { name: "minAccuracy", label: "Minimum accuracy (%)", kind: "number", nullable: true },
      { name: "maxErrors", label: "Error limit", kind: "number", nullable: true },
      { name: "errorMode", label: "Errors counted", kind: "select", options: EXAM_ERROR_MODES },
      { name: "requireCompletion", label: "Must finish the passage", kind: "boolean" },
      { name: "allowBackspace", label: "Backspace allowed", kind: "boolean" },
      { name: "showLiveStats", label: "Show live statistics", kind: "boolean" },
      { name: "maxAttemptsPerDay", label: "Attempts per day", kind: "number", nullable: true },
      { name: "position", label: "Position", kind: "number" },
      { name: "isPublished", label: "Published", kind: "boolean" },
    ],
    blank: {
      languageCode: "en",
      difficulty: "INTERMEDIATE",
      durationSeconds: 300,
      passageKind: "PARAGRAPH",
      speedBasis: "NET",
      errorMode: "UNCORRECTED",
      minWpm: 30,
      minAccuracy: 92,
      requireCompletion: false,
      allowBackspace: true,
      showLiveStats: false,
      position: 100,
      isPublished: false,
    },
  },
  {
    id: "languages",
    label: "Languages",
    singular: "language",
    paged: false,
    schema: adminLanguageSchema,
    key: (item) => str(item.code),
    title: (item) => `${str(item.name)} (${str(item.nativeName)})`,
    subtitle: (item) => {
      const usage = item.usage as Record<string, number> | undefined;
      return `${str(item.code)} · ${str(item.direction)} · ${String(usage?.courses ?? 0)} courses, ${String(usage?.passages ?? 0)} passages`;
    },
    fields: [
      {
        name: "code",
        label: "Code",
        kind: "text",
        createOnly: true,
        hint: "ISO 639 code, e.g. en, ur.",
      },
      { name: "name", label: "Name", kind: "text" },
      { name: "nativeName", label: "Native name", kind: "text" },
      { name: "direction", label: "Direction", kind: "select", options: TEXT_DIRECTIONS },
      { name: "isActive", label: "Active", kind: "boolean" },
    ],
    blank: { direction: "LTR", isActive: true },
  },
];

export const resourceById = (id: ContentResource): ResourceDef => {
  const def = RESOURCES.find((resource) => resource.id === id);
  if (!def) throw new Error(`Unknown content resource ${id}`);
  return def;
};

// --- Form values ----------------------------------------------------------------------------

export type FormValues = Record<string, string | boolean>;

/** An item (or a blank one) as editable form values. */
export function toFormValues(def: ResourceDef, item: Record<string, unknown>): FormValues {
  const values: FormValues = {};
  for (const field of def.fields) {
    const value = item[field.name];
    switch (field.kind) {
      case "boolean":
        values[field.name] = value === true;
        break;
      case "lines":
        values[field.name] = Array.isArray(value) ? value.join("\n") : "";
        break;
      case "json":
        values[field.name] = JSON.stringify(
          field.name === "exercises" && Array.isArray(value)
            ? value.map((exercise: Record<string, unknown>) => {
                // Server bookkeeping is not edited.
                const { position: _position, isActive: _active, ...rest } = exercise;
                return rest;
              })
            : (value ?? null),
          null,
          2,
        );
        break;
      default:
        values[field.name] =
          typeof value === "string" || typeof value === "number" ? String(value) : "";
    }
  }
  return values;
}

export class FormError extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

/** Form values as a request body. Only syntax is checked here; the server validates. */
export function toPayload(
  def: ResourceDef,
  values: FormValues,
  mode: "create" | "update",
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of def.fields) {
    if (mode === "update" && field.createOnly) continue;
    const raw = values[field.name];
    if (field.kind === "boolean") {
      body[field.name] = raw === true;
      continue;
    }
    const text = typeof raw === "string" ? raw : "";
    switch (field.kind) {
      case "number": {
        if (text.trim() === "") {
          if (field.nullable) body[field.name] = null;
          break;
        }
        const number = Number(text);
        if (!Number.isFinite(number)) throw new FormError(field.name, "Enter a number");
        body[field.name] = number;
        break;
      }
      case "lines":
        body[field.name] = text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean);
        break;
      case "json":
        try {
          body[field.name] = JSON.parse(text) as unknown;
        } catch {
          throw new FormError(field.name, "This is not valid JSON");
        }
        break;
      default:
        if (text.trim() === "" && field.nullable) body[field.name] = null;
        else if (text.trim() !== "" || !field.nullable) body[field.name] = text;
    }
  }
  return body;
}
