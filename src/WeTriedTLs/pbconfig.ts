// SPDX-FileCopyrightText: 2027 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  ContentFormatBadge,
  ContentSourceBadge,
  ContentTranslationBadge,
} from "@inkdex/extension-badges";
import { ContentRating, SourceIntents, type ExtensionInfo } from "@paperback/types";

export default {
  name: "We Tried TLs",
  description: "Read translated web novels and comics from We Tried TLs.",
  version: "1.0.0-alpha.1",
  icon: "icon.png",
  language: "multi",
  contentRating: ContentRating.MATURE,
  capabilities: [
    SourceIntents.SETTINGS_FORM_PROVIDING,
    SourceIntents.DISCOVER_SECTION_PROVIDING,
    SourceIntents.SEARCH_RESULT_PROVIDING,
    SourceIntents.CHAPTER_PROVIDING,
    SourceIntents.CLOUDFLARE_BYPASS_PROVIDING,
  ],
  badges: [
    ContentFormatBadge.WebNovel,
    ContentFormatBadge.Webtoon,
    ContentSourceBadge.Scanlator,
    ContentTranslationBadge.Good,
  ],
  developers: [
    {
      name: "vikas5914",
      github: "https://github.com/vikas5914",
    },
  ],
} satisfies ExtensionInfo;
