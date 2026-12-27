// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  AdvancedSearchForm,
  ButtonRow,
  closureSelector,
  Form,
  InputRow,
  Section,
  SelectRow,
  ToggleRow,
  TriStateSelectRow,
  type FormSectionElement,
} from "@paperback/types";

import { DEFAULT_DOMAIN, GENRES, STATUSES, TYPES, type SearchMetadata } from "./models";

const DOMAIN_KEY = "domain";

export function getDomain(): string {
  return (Application.getState(DOMAIN_KEY) as string | undefined) ?? DEFAULT_DOMAIN;
}

export class SettingsForm extends Form {
  override readonly requiresExplicitSubmission = true;
  private domain = getDomain();

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section({ id: "domain", footer: "Change this when Kiryuu moves to a new address." }, [
        InputRow("domain", {
          title: "Domain",
          value: this.domain,
          onValueChange: closureSelector(this, "domain", async (value) => {
            this.domain = value;
          }),
        }),
        ButtonRow("reset", {
          title: "Reset to Default",
          onSelect: closureSelector(this, "reset", async () => {
            this.domain = DEFAULT_DOMAIN;
            this.reloadForm();
          }),
        }),
      ]),
    ];
  }

  override async formDidSubmit(): Promise<void> {
    const host = this.domain.trim().match(/^(?:https?:\/\/)?([\w-]+(?:\.[\w-]+)+)\/*$/i)?.[1];
    if (!host) throw new Error(`Enter an address such as ${DEFAULT_DOMAIN}`);

    const domain = `https://${host.toLowerCase()}`;
    Application.setState(domain === DEFAULT_DOMAIN ? undefined : domain, DOMAIN_KEY);
  }
}

export class SearchForm extends AdvancedSearchForm {
  private readonly filters: Required<SearchMetadata>;

  constructor(metadata: SearchMetadata | undefined) {
    super();
    this.filters = {
      genres: metadata?.genres ?? {},
      genreMode: metadata?.genreMode ?? "AND",
      types: metadata?.types ?? [],
      statuses: metadata?.statuses ?? [],
    };
  }

  override getSections(): FormSectionElement<unknown>[] {
    return [
      Section("genres", [
        TriStateSelectRow("genres", {
          title: "Genres",
          layout: "flow",
          value: this.filters.genres,
          items: GENRES,
          allowExclusion: true,
          allowEmptySelection: true,
          onValueChange: closureSelector(this, "genres", async (value) => {
            this.filters.genres = value;
          }),
        }),
        ToggleRow("genreMode", {
          title: "Match All Included Genres",
          value: this.filters.genreMode === "AND",
          onValueChange: closureSelector(this, "genreMode", async (value) => {
            this.filters.genreMode = value ? "AND" : "OR";
          }),
        }),
      ]),
      Section("filters", [
        SelectRow("types", {
          title: "Type",
          layout: "list",
          value: this.filters.types,
          items: TYPES,
          minItemCount: 0,
          maxItemCount: TYPES.length,
          onValueChange: closureSelector(this, "types", async (value) => {
            this.filters.types = value;
          }),
        }),
        SelectRow("statuses", {
          title: "Status",
          layout: "list",
          value: this.filters.statuses,
          items: STATUSES,
          minItemCount: 0,
          maxItemCount: STATUSES.length,
          onValueChange: closureSelector(this, "statuses", async (value) => {
            this.filters.statuses = value;
          }),
        }),
      ]),
    ];
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return this.filters;
  }
}
