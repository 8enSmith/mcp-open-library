export interface OpenLibraryInsideEdition {
  key: string;
  title?: string;
  work_key?: string;
  authors?: { key?: string; name: string }[];
}

export interface OpenLibraryInsideHit {
  highlight?: { text?: string[] };
  fields?: {
    identifier?: string[];
    meta_title?: string[];
    meta_creator?: string[];
    meta_year?: number[];
  };
  edition?: OpenLibraryInsideEdition;
  availability?: { status?: string };
}

export interface OpenLibraryInsideResponse {
  error?: string;
  all_words_fallback?: boolean;
  hits?: {
    total?: number;
    hits?: OpenLibraryInsideHit[];
  };
}

export interface InsideAuthor {
  key?: string;
  name: string;
}

export interface InsideResult {
  title?: string;
  authors?: InsideAuthor[];
  year?: number;
  edition_key?: string;
  work_key?: string;
  archive_id?: string;
  availability?: string;
  snippets?: string[];
}

export interface InsideResults {
  num_found: number;
  offset: number;
  limit: number;
  note?: string;
  results: InsideResult[];
}
