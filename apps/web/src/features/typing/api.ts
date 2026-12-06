import { wordsResponseSchema, type WordsQueryInput } from "@typinglab/shared";
import { useQuery } from "@tanstack/react-query";

import { apiRequest } from "@/lib/api-client";

export const typingKeys = {
  words: (query: WordsQueryInput) => ["typing", "words", query] as const,
};

export function useWordsQuery(query: WordsQueryInput) {
  return useQuery({
    queryKey: typingKeys.words(query),
    queryFn: ({ signal }) =>
      apiRequest("/typing/words", wordsResponseSchema, {
        query: { language: query.language, count: query.count, seed: query.seed },
        signal,
      }),
  });
}
