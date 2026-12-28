// SPDX-FileCopyrightText: 2026 Vikas Kapadiya
//
// SPDX-License-Identifier: AGPL-3.0-or-later

import {
  AdvancedSearchForm,
  ButtonRow,
  closureSelector,
  Form,
  LabelRow,
  Section,
  SelectRow,
  ToggleRow,
  TriStateSelectRow,
  WebViewRow,
  type FormSectionElement,
} from "@paperback/types";

import {
  DOMAIN,
  GENRES,
  STATUSES,
  type SearchMetadata,
  type TagGroup,
  type TriState,
} from "./models";
import { cookieStorage, fetchUsername, saveCookies } from "./network";

const USERNAME_KEY = "username";

export class SettingsForm extends Form {
  override readonly requiresExplicitSubmission = false;

  override getSections(): FormSectionElement<unknown>[] {
    const username = Application.getState(USERNAME_KEY) as string | undefined;

    return [
      Section(
        {
          id: "account",
          footer:
            "Guests can read the first 10 chapters of a novel. A free WTR-LAB account opens the other chapters.",
        },
        [
          LabelRow("status", { title: "Account", value: username ?? "Guest" }),
          WebViewRow("signIn", {
            title: "Sign In",
            isHidden: username !== undefined,
            request: { url: `${DOMAIN}/en/auth/login`, method: "GET" },
            onComplete: closureSelector(this, "signIn", async (cookies) => {
              saveCookies(cookies);
              const name = await fetchUsername();
              if (!name) throw new Error("WTR-LAB did not sign you in. Try again.");

              Application.setState(name, USERNAME_KEY);
              this.reloadForm();
            }),
            onCancel: closureSelector(this, "cancelSignIn", async () => {}),
          }),
          ButtonRow("signOut", {
            title: "Sign Out",
            isHidden: username === undefined,
            onSelect: closureSelector(this, "signOut", async () => {
              cookieStorage.cookies = [];
              Application.setState(undefined, USERNAME_KEY);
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
    private readonly tagGroups: TagGroup[],
  ) {
    super();
    this.filters = {
      genres: metadata?.genres ?? {},
      genreMode: metadata?.genreMode ?? "and",
      tags: metadata?.tags ?? {},
      tagMode: metadata?.tagMode ?? "and",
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
          value: this.filters.genreMode === "and",
          onValueChange: closureSelector(this, "genreMode", async (value) => {
            this.filters.genreMode = value ? "and" : "or";
          }),
        }),
      ]),
      Section("filters", [
        SelectRow("statuses", {
          title: "Status",
          layout: "list",
          value: this.filters.statuses,
          items: STATUSES.map((title) => ({ id: title.toLowerCase(), title })),
          minItemCount: 0,
          maxItemCount: STATUSES.length,
          onValueChange: closureSelector(this, "statuses", async (value) => {
            this.filters.statuses = value;
          }),
        }),
      ]),
      Section({ id: "tags", header: "Tags" }, [
        ...this.tagGroups.map((group) => this.tagRow(group)),
        ToggleRow("tagMode", {
          title: "Match All Included Tags",
          value: this.filters.tagMode === "and",
          onValueChange: closureSelector(this, "tagMode", async (value) => {
            this.filters.tagMode = value ? "and" : "or";
          }),
        }),
      ]),
    ];
  }

  private tagRow({ id, title, tags }: TagGroup) {
    const pick = (inGroup: boolean): TriState =>
      Object.fromEntries(
        Object.entries(this.filters.tags).filter(
          ([tagId]) => tags.some((tag) => tag.id === tagId) === inGroup,
        ),
      );

    return TriStateSelectRow(`tags-${id}`, {
      title,
      layout: "list",
      value: pick(true),
      items: tags,
      allowExclusion: true,
      allowEmptySelection: true,
      onValueChange: closureSelector(this, `tags-${id}`, async (value) => {
        this.filters.tags = { ...pick(false), ...value };
      }),
    });
  }

  override getSearchQueryMetadata(): SearchMetadata {
    return this.filters;
  }
}
