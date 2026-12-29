// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  AdvancedSearchForm,
  Form,
  Section,
  SelectRow,
  StepperRow,
  closureSelector,
  type FormSectionElement,
} from "@paperback/types";

import {
  ALLOWED_BLOCKED_TAGS_KEY,
  BLOCKED_TAG_OPTIONS,
  BLOCKED_TAGS,
  CATEGORIES,
  DEFAULT_IMAGE_BURST_LIMIT,
  DEFAULT_IMAGE_RATE_LIMIT,
  IMAGE_BURST_LIMIT_KEY,
  IMAGE_RATE_LIMIT_KEY,
  LANGUAGES,
  MAX_IMAGE_BURST_LIMIT,
  MAX_IMAGE_RATE_LIMIT,
  MIN_IMAGE_BURST_LIMIT,
  TAGS,
  getActiveBlockedTags,
  getImageBurstLimit,
  getImageRateLimit,
  type SearchMetadata,
} from "./models";

export class SettingsForm extends Form {
  override readonly requiresExplicitSubmission = false;

  override getSections(): FormSectionElement<unknown>[] {
    const imageRate = getImageRateLimit();
    const imageBurst = getImageBurstLimit();

    return [
      Section(
        {
          id: "blockedTags",
          footer:
            "These tags are blocked by default. Clear a tag to show its galleries. To search for a tag, type its name in the search bar.",
        },
        [
          SelectRow("blockedTags", {
            title: "Blocked tags",
            layout: "list",
            value: Object.keys(getActiveBlockedTags()),
            items: BLOCKED_TAG_OPTIONS,
            minItemCount: 0,
            maxItemCount: BLOCKED_TAG_OPTIONS.length,
            onValueChange: closureSelector(this, "blockedTags", async (value) => {
              const blocked = new Set(value);
              const allowed = Object.keys(BLOCKED_TAGS).filter((id) => !blocked.has(id));
              Application.setState(
                allowed.length > 0 ? allowed : undefined,
                ALLOWED_BLOCKED_TAGS_KEY,
              );
              this.reloadForm();
            }),
          }),
        ],
      ),
      Section(
        {
          id: "imageLoading",
          header: "Image loading",
          footer:
            "IMHentai blocks images for 60 seconds after about 200 images in a minute. The default (3 per second, burst 20) stays below that limit. Set 0 for no limit.",
        },
        [
          StepperRow("imageRateLimit", {
            title: "Images per second",
            subtitle: imageRate === 0 ? "No limit" : `${imageRate} per second`,
            value: imageRate,
            minValue: 0,
            maxValue: MAX_IMAGE_RATE_LIMIT,
            stepValue: 1,
            loopOver: false,
            onValueChange: closureSelector(this, "imageRateLimit", async (value) => {
              Application.setState(
                value === DEFAULT_IMAGE_RATE_LIMIT ? undefined : value,
                IMAGE_RATE_LIMIT_KEY,
              );
              this.reloadForm();
            }),
          }),
          StepperRow("imageBurstLimit", {
            title: "Initial burst",
            subtitle: `${imageBurst} images`,
            value: imageBurst,
            minValue: MIN_IMAGE_BURST_LIMIT,
            maxValue: MAX_IMAGE_BURST_LIMIT,
            stepValue: 5,
            loopOver: false,
            isHidden: imageRate === 0,
            onValueChange: closureSelector(this, "imageBurstLimit", async (value) => {
              Application.setState(
                value === DEFAULT_IMAGE_BURST_LIMIT ? undefined : value,
                IMAGE_BURST_LIMIT_KEY,
              );
              this.reloadForm();
            }),
          }),
        ],
      ),
    ];
  }
}

export class SearchForm extends AdvancedSearchForm {
  private readonly filters: Required<SearchMetadata>;

  constructor(metadata: SearchMetadata | undefined) {
    super();
    this.filters = {
      tags: metadata?.tags ?? [],
      categories: metadata?.categories ?? [],
      languages: metadata?.languages ?? [],
    };
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section(
        {
          id: "tags",
          footer: "To use other tags, type them in the search bar with a comma between them.",
        },
        [
          SelectRow("tags", {
            title: "Tags",
            layout: "flow",
            value: this.filters.tags,
            items: TAGS,
            minItemCount: 0,
            maxItemCount: TAGS.length,
            onValueChange: closureSelector(this, "tags", async (value) => {
              this.filters.tags = value;
            }),
          }),
        ],
      ),
      Section("filters", [
        SelectRow("categories", {
          title: "Category",
          layout: "list",
          value: this.filters.categories,
          items: CATEGORIES,
          minItemCount: 0,
          maxItemCount: CATEGORIES.length,
          onValueChange: closureSelector(this, "categories", async (value) => {
            this.filters.categories = value;
          }),
        }),
        SelectRow("languages", {
          title: "Language",
          layout: "list",
          value: this.filters.languages,
          items: LANGUAGES,
          minItemCount: 0,
          maxItemCount: LANGUAGES.length,
          onValueChange: closureSelector(this, "languages", async (value) => {
            this.filters.languages = value;
          }),
        }),
      ]),
    ];
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return this.filters;
  }
}
