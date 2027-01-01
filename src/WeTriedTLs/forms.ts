// SPDX-FileCopyrightText: 2027 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  AdvancedSearchForm,
  closureSelector,
  Form,
  Section,
  SelectRow,
  ToggleRow,
  TriStateSelectRow,
  type FormSectionElement,
  type Tag,
} from "@paperback/types";

import {
  COMIC_QUALITIES,
  COMIC_QUALITY_KEY,
  getComicQuality,
  getLanguage,
  LANGUAGE_KEY,
  LANGUAGES,
  SERIES_TYPES,
  STATUSES,
  type SearchMetadata,
  type SeriesTypeFilter,
  type StatusFilter,
} from "./models";

export class SettingsForm extends Form {
  override readonly requiresExplicitSubmission = false;

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section(
        {
          id: "catalog",
          header: "Catalog",
          footer: "Pick which language catalog to show in Discover and Search.",
        },
        [
          SelectRow("language", {
            title: "Language",
            layout: "list",
            value: [getLanguage()],
            items: LANGUAGES,
            minItemCount: 1,
            maxItemCount: 1,
            onValueChange: closureSelector(this, "language", async (value) => {
              const next = value[0] === "vi" ? "vi" : "en";
              Application.setState(next === "en" ? undefined : next, LANGUAGE_KEY);
              Application.invalidateDiscoverSections();
              this.reloadForm();
            }),
          }),
        ],
      ),
      Section(
        {
          id: "comics",
          header: "Comics",
          footer: "Data Saver loads smaller comic images to reduce bandwidth.",
        },
        [
          SelectRow("comicQuality", {
            title: "Image quality",
            layout: "list",
            value: [getComicQuality()],
            items: COMIC_QUALITIES,
            minItemCount: 1,
            maxItemCount: 1,
            onValueChange: closureSelector(this, "comicQuality", async (value) => {
              const next = value[0] === "saver" ? "saver" : "standard";
              Application.setState(next === "standard" ? undefined : next, COMIC_QUALITY_KEY);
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

  constructor(
    metadata: SearchMetadata | undefined,
    private readonly genres: Tag[],
  ) {
    super();
    this.filters = {
      seriesType: metadata?.seriesType ?? "All",
      status: metadata?.status ?? "All",
      genres: metadata?.genres ?? {},
      tagMatch: metadata?.tagMatch ?? "all",
      originalOnly: metadata?.originalOnly ?? false,
    };
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section("filters", [
        SelectRow("seriesType", {
          title: "Type",
          layout: "list",
          value: [this.filters.seriesType],
          items: SERIES_TYPES,
          minItemCount: 1,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "seriesType", async (value) => {
            this.filters.seriesType = (value[0] as SeriesTypeFilter | undefined) ?? "All";
          }),
        }),
        SelectRow("status", {
          title: "Status",
          layout: "list",
          value: [this.filters.status],
          items: STATUSES,
          minItemCount: 1,
          maxItemCount: 1,
          onValueChange: closureSelector(this, "status", async (value) => {
            this.filters.status = (value[0] as StatusFilter | undefined) ?? "All";
          }),
        }),
        ToggleRow("originalOnly", {
          title: "WeTried Originals Only",
          value: this.filters.originalOnly,
          onValueChange: closureSelector(this, "originalOnly", async (value) => {
            this.filters.originalOnly = value;
          }),
        }),
      ]),
      Section("genres", [
        TriStateSelectRow("genres", {
          title: "Genres",
          layout: "flow",
          value: this.filters.genres,
          items: this.genres,
          allowExclusion: true,
          allowEmptySelection: true,
          onValueChange: closureSelector(this, "genres", async (value) => {
            this.filters.genres = value;
          }),
        }),
        ToggleRow("tagMatch", {
          title: "Match All Included Genres",
          value: this.filters.tagMatch === "all",
          onValueChange: closureSelector(this, "tagMatch", async (value) => {
            this.filters.tagMatch = value ? "all" : "any";
          }),
        }),
      ]),
    ];
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return this.filters;
  }
}
