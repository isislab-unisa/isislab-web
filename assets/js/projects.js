
(() => {
  "use strict";

  const ROOT_ID = "projects-app";

  const DATA_IDS = {
    projects: "projects-data",
    config: "projects-config",
    taxonomy: "projects-taxonomy"
  };

  const FIELD = {
    id: "id",
    title: "Titolo",
    acronym: "Acronimo",
    status: "Stato",
    funding: "Tipo di finanziamento",
    program: "Programme",
    period: "Periodo",
    start: "Inizio",
    end: "Fine",
    extension: "Proroga",
    responsible: "Responsabile",
    role: "Ruolo",
    funder: "Finanziatore",
    amount: "Importo (euro)",
    description: "Descrizione",
    partners: "Partner",
    links: "Link",
    logos: "logos",
    keywords: "keywords"
  };

  const state = {
    language: "it",
    projects: [],
    config: {},
    taxonomy: {},
    filters: {
      search: "",
      funding_family: "",
      program: "",
      status: "",
      thematic_area: "",
      year: ""
    },
    selectedProject: null,
    selectedYear: null
  };

  const root = document.getElementById(ROOT_ID);
  if (!root) return;

  function readJson(id) {
    const element = document.getElementById(id);

    if (!element) {
      throw new Error(`Elemento dati non trovato: #${id}`);
    }

    return JSON.parse(element.textContent);
  }

  function initialize() {
    try {
      const projectData = readJson(DATA_IDS.projects);

      state.config = readJson(DATA_IDS.config);
      state.taxonomy = readJson(DATA_IDS.taxonomy);

      state.projects = Array.isArray(projectData)
        ? projectData
        : (projectData.projects || []);

      state.language =
        root.dataset.language === "en" ? "en" : "it";

      if (root.dataset.view === "detail") {
        renderStandaloneDetail();
      } else {
        render();
      }
    } catch (error) {
      console.error("Errore inizializzazione Projects:", error);

      root.textContent =
        state.language === "en"
          ? "Unable to load projects."
          : "Impossibile caricare i progetti.";
    }
  }

  function t(key) {
    return state.config.interface?.[state.language]?.[key] || key;
  }

  function value(project, field) {
    const result = project[field];

    if (result === null || result === undefined) return "";

    if (typeof result === "object" && !Array.isArray(result)) {
      return result[state.language] ?? result.it ?? result.en ?? "";
    }

    return result;
  }

  function text(value) {
    if (Array.isArray(value)) {
      return value.map(item => text(item)).filter(Boolean).join(", ");
    }

    if (typeof value === "object" && value !== null) {
      return String(
        value[state.language] ??
        value.it ??
        value.en ??
        ""
      );
    }

    return String(value ?? "");
  }

  function normalize(value) {
    return text(value).trim().toLocaleLowerCase();
  }

  function projectTitle(project) {
    return text(value(project, FIELD.title)) ||
      text(value(project, FIELD.id));
  }

  function fundingLabel(project) {
    const raw = value(project, FIELD.funding);

    const family = state.config.funding_families?.find(item =>
      normalize(item.label?.it) === normalize(raw)
    );

    return family?.label?.[state.language] || text(raw);
  }

  function fundingColor(project) {
    const raw = value(project, FIELD.funding);

    const family = state.config.funding_families?.find(item =>
      normalize(item.label?.it) === normalize(raw)
    );

    return family?.color || "#64748B";
  }

  function projectAreas(project) {
    const assignments =
      state.taxonomy.project_assignments || {};

    const assigned = assignments[project.id] || [];
    const areas = state.taxonomy.thematic_areas || [];

    return assigned.map(id =>
      areas.find(area => area.id === id)
    ).filter(Boolean);
  }

  function createElement(tag, className, content) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (content !== undefined) {
      element.textContent = content;
    }

    return element;
  }

  function createPartnerLink(partner) {
    const match = partner.match(/^(.*?)\s*\((https?:\/\/[^)]+)\)$/);

    if (!match) {
      return createElement("span", "", partner);
    }

    const [, label, url] = match;
    const link = document.createElement("a");

    link.href = url;
    link.textContent = label.trim();
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    return link;
  }

  function addOption(select, value, label) {
    const option = document.createElement("option");

    option.value = value;
    option.textContent = label;

    select.appendChild(option);
  }

  function uniqueValues(field) {
    return [...new Set(
      state.projects
        .map(project => text(value(project, field)).trim())
        .filter(Boolean)
    )].sort((a, b) => a.localeCompare(
      b,
      state.language === "it" ? "it" : "en"
    ));
  }

  function uniqueYears() {
    return [...new Set(
      state.projects
        .map(project => {
          const start = text(value(project, FIELD.start)).trim();
          const match = start.match(/\b(19|20)\d{2}\b/);
          return match ? match[0] : "";
        })
        .filter(Boolean)
    )].sort((a, b) => Number(b) - Number(a));
  }

  function render() {
    root.replaceChildren();

    const filters = createElement("div", "projects-filters");
    const results = createElement("div", "projects-results");
    const grid = createElement("div", "projects-grid");

    filters.appendChild(createSearch());

    filters.appendChild(createSelect(
      "status",
      t("all_statuses"),
      uniqueValues(FIELD.status)
    ));

    filters.appendChild(createSelect(
      "program",
      t("all_programmes"),
      uniqueValues(FIELD.program)
    ));

    const areas = state.taxonomy.thematic_areas || [];
    const assignments = state.taxonomy.project_assignments || {};

    const hasAreas = Object.keys(assignments).length > 0 &&
      areas.length > 0;

    if (hasAreas) {
      filters.appendChild(createSelect(
        "thematic_area",
        t("all_areas"),
        areas.map(area => ({
          value: area.id,
          label: area.label?.[state.language] || area.id
        }))
      ));
    }

    filters.appendChild(createSelect(
      "year",
      t("all_years"),
      uniqueYears()
    ));

    const clearButton = createElement("button", "projects-clear");
    clearButton.type = "button";
    clearButton.textContent = t("reset_filters");
    clearButton.addEventListener("click", () => {
      Object.keys(state.filters).forEach(key => {
        state.filters[key] = "";
      });
      render();
    });
    filters.appendChild(clearButton);

    results.appendChild(createElement("p", "projects-count"));
    results.appendChild(grid);

    root.appendChild(filters);
    root.appendChild(results);

    renderCards();
  }

  function createSearch() {
    const wrapper = createElement("div", "project-search-control");
    const label = createElement("label");
    const input = document.createElement("input");

    input.type = "search";
    input.id = "projects-search-input";
    input.placeholder = t("search_placeholder");
    input.value = state.filters.search;

    label.htmlFor = input.id;
    label.textContent = t("search");

    input.addEventListener("input", () => {
      state.filters.search = input.value;
      renderCards();
    });

    wrapper.appendChild(label);
    wrapper.appendChild(input);

    return wrapper;
  }

  function createSelect(filterId, placeholder, values) {
    const wrapper = createElement("div", "project-filter-control");
    const label = createElement("label");
    const select = document.createElement("select");

    select.id = `projects-filter-${filterId}`;
    select.dataset.filter = filterId;

    const labelKeys = {
      status: "status",
      program: "programme",
      thematic_area: "thematic_area",
      year: "year"
    };

    label.htmlFor = select.id;
    label.textContent = t(labelKeys[filterId] || filterId);

    addOption(select, "", placeholder);

    values.forEach(item => {
      if (typeof item === "string") {
        addOption(select, item, item);
      } else {
        addOption(select, item.value, item.label);
      }
    });

    select.value = state.filters[filterId];

    select.addEventListener("change", () => {
      state.filters[filterId] = select.value;
      renderCards();
    });

    wrapper.appendChild(label);
    wrapper.appendChild(select);

    return wrapper;
  }

  function matchesSearch(project, query) {
    if (!query) return true;

    const fields = state.config.search_fields || [];

    const searchable = fields
      .map(field => text(value(project, field)))
      .join(" ")
      .toLocaleLowerCase();

    return searchable.includes(query);
  }

  function filteredProjects() {
    return state.projects.filter(project => {
      const filters = state.filters;

      if (!matchesSearch(project, normalize(filters.search))) {
        return false;
      }

      if (
        filters.funding_family &&
        text(value(project, FIELD.funding)) !== filters.funding_family
      ) {
        return false;
      }

      if (
        filters.program &&
        text(value(project, FIELD.program)) !== filters.program
      ) {
        return false;
      }

      if (
        filters.status &&
        text(value(project, FIELD.status)) !== filters.status
      ) {
        return false;
      }

      if (filters.thematic_area) {
        const areas = projectAreas(project).map(area => area.id);

        if (!areas.includes(filters.thematic_area)) {
          return false;
        }
      }

      if (filters.year) {
        const start = text(value(project, FIELD.start)).trim();
        const match = start.match(/\b(19|20)\d{2}\b/);
        const year = match ? match[0] : "";

        if (year !== filters.year) {
          return false;
        }
      }

      return true;
    });
  }

  function renderCards() {
    const grid = root.querySelector(".projects-grid");
    const count = root.querySelector(".projects-count");

    if (!grid || !count) return;

    grid.replaceChildren();

    const projects = filteredProjects();

    const noun = projects.length === 1
      ? t("results_singular")
      : t("results_plural");

    count.textContent = `${projects.length} ${noun}`;

    if (!projects.length) {
      grid.appendChild(createElement(
        "p",
        "projects-no-results",
        t("no_results")
      ));

      return;
    }

    const groups = new Map();

    projects.forEach(project => {
      const start = text(value(project, FIELD.start)).trim();
      const match = start.match(/\b(19|20)\d{2}\b/);

      const year = match ? match[0] : "Anno non specificato";

      if (!groups.has(year)) {
        groups.set(year, []);
      }

      groups.get(year).push(project);
    });

    const sortedYears = [...groups.keys()].sort((a, b) => {
      if (a === "Anno non specificato") return 1;
      if (b === "Anno non specificato") return -1;

      return Number(b) - Number(a);
    });

    sortedYears.forEach(year => {
      const section = createElement("section", "projects-year-group");

      const heading = createElement(
        "h2",
        "projects-year-title",
        year
      );

      const yearGrid = createElement("div", "projects-grid");

      section.appendChild(heading);

      groups.get(year).forEach(project => {
        yearGrid.appendChild(createCard(project));
      });

      section.appendChild(yearGrid);
      grid.appendChild(section);
    });
  }

  


  function createCard(project) {
    const card = createElement("article", "project-card");

  card.style.setProperty(
    "--program-color",
    "#24547a"
  );

    const link = createElement("a", "project-card-link");

    const detailUrl = state.language === "en"
      ? "/en/projects-catalog/detail/"
      : "/gestione-progetti/dettaglio/";

    link.href = detailUrl + "?id=" + encodeURIComponent(project.id);

    // Fascia superiore con il titolo
    const titleBand = createElement("div", "project-card-title-band");

    titleBand.appendChild(createElement(
      "h3",
      "project-card-title",
      text(value(project, FIELD.acronym)) || projectTitle(project)
    ));

    link.appendChild(titleBand);

    const logos = project[FIELD.logos];
    const logoContainer = createElement("div", "project-card-logos");

    let projectLogo = "";
    let partnerLogos = [];

    if (Array.isArray(logos)) {
      // Compatibilità con il vecchio formato
      partnerLogos = logos.slice(0, 3);
    } else if (logos && typeof logos === "object") {
      projectLogo = logos.progetto || "";
      partnerLogos = Array.isArray(logos.partner)
        ? logos.partner
        : [];
    }

    // Logo del progetto in posizione principale
    if (projectLogo) {
      const mainLogo = createElement(
        "div",
        "project-card-main-logo"
      );

      const image = document.createElement("img");
      image.src = projectLogo;
      image.alt = projectTitle(project) + " - logo progetto";
      image.loading = "lazy";

      mainLogo.appendChild(image);
      logoContainer.appendChild(mainLogo);
    }

    // Loghi partner
    if (partnerLogos.length) {
      const partners = createElement(
        "div",
        "project-card-partners"
      );

      partnerLogos.slice(0, 2).forEach((path, index) => {
        if (!path) return;

        const logo = document.createElement("img");
        logo.src = path;
        logo.alt = projectTitle(project) + " - partner " + (index + 1);
        logo.loading = "lazy";
        partners.appendChild(logo);
      });

      logoContainer.appendChild(partners);
    }

    link.appendChild(logoContainer);

    const content = createElement("div", "project-card-content");

    const footer = createElement("div", "project-card-footer");

    footer.appendChild(createElement(
      "span",
      "project-read-more",
      state.language === "en"
        ? "Discover the project →"
        : "Scopri il progetto →"
    ));

    content.appendChild(footer);
    link.appendChild(content);
    card.appendChild(link);

    return card;
  }


 

  function addDetailField(container, label, content) {
    const cleanContent = text(content).trim();

    if (!cleanContent) return;

    const wrapper = createElement("div", "project-info-tile");

    wrapper.appendChild(createElement(
      "span",
      "project-info-label",
      label
    ));

    wrapper.appendChild(createElement(
      "strong",
      "",
      cleanContent
    ));

    container.appendChild(wrapper);
  }

  // Rendering della descrizione in paragrafi.
  function renderDescription(container, label, content) {
    const raw = text(content).trim();

    if (!raw) return;

    const wrapper = createElement("div", "project-info-tile");

    wrapper.appendChild(createElement(
      "span",
      "project-info-label",
      label
    ));

    const description = createElement(
      "div",
      "project-description-content"
    );

    raw.split(/\n\s*\n/)
      .map(paragraph => paragraph.trim())
      .filter(Boolean)
      .forEach(paragraph => {
        description.appendChild(createElement(
          "p",
          "",
          paragraph.replace(/\s*\n\s*/g, " ")
        ));
      });

    wrapper.appendChild(description);
    container.appendChild(wrapper);
  }

  // Rendering dei partner come elenco puntato.
  function addDetailPartners(container, label, content) {
    const partners = text(content)
      .split("|")
      .map(partner => partner.trim())
      .filter(Boolean);

    if (!partners.length) return;

    const wrapper = createElement("div", "project-info-tile");

    wrapper.appendChild(createElement(
      "span",
      "project-info-label",
      label
    ));

    const list = document.createElement("ul");

    partners.forEach(partner => {
      const item = createElement("li", "");
      item.appendChild(createPartnerLink(partner));
      list.appendChild(item);
    });

    wrapper.appendChild(list);
    container.appendChild(wrapper);
  }

  function renderStandaloneDetail() {
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get("id");

    const project = state.projects.find(
      item => String(value(item, FIELD.id)) === projectId
    );

    root.replaceChildren();

    if (!project) {
      root.appendChild(createElement(
        "p",
        "projects-no-results",
        state.language === "en"
          ? "Project not found."
          : "Progetto non trovato."
      ));

      return;
    }

    // Titolo principale della pagina, esterno alla scheda.
    const pageTitle = projectTitle(project);

    const pageHeading = document.querySelector(".page-hero h1");
    if (pageHeading) pageHeading.textContent = pageTitle;

    const breadcrumb = document.querySelector(".breadcrumbs span:last-child");
    if (breadcrumb) breadcrumb.textContent = pageTitle;

    const detail = createElement("article", "project-detail");

    detail.hidden = false;

    const back = createElement(
      "a",
      "project-detail-back",
      state.language === "en"
        ? "Back to projects"
        : "Torna ai progetti"
    );

    back.href = state.language === "en"
      ? "/en/projects-catalog/"
      : "/gestione-progetti/";

    detail.appendChild(back);

    const mainBox = createElement("div", "project-main-box");

    // I loghi rimangono all'interno della scheda bianca.
    renderDetailLogos(mainBox, project);

    const information = createElement(
      "section",
      "project-information"
    );

    addDetailField(information, t("status"), value(project, FIELD.status));

    addDetailField(
      information,
      t("funding_family"),
      fundingLabel(project)
    );

    addDetailField(information, t("period"), value(project, FIELD.period));

    addDetailField(
      information,
      t("responsible"),
      value(project, FIELD.responsible)
    );

    addDetailField(information, t("role"), value(project, FIELD.role));

    addDetailField(
      information,
      t("programme"),
      value(project, FIELD.program)
    );

    addDetailField(information, t("funder"), value(project, FIELD.funder));
    addDetailField(information, t("amount"), value(project, FIELD.amount));

    mainBox.appendChild(information);

    const description = value(project, FIELD.description);

    if (description) {
      const section = createElement(
        "section",
        "project-description-box"
      );

      section.appendChild(createElement(
        "h3",
        "",
        t("description")
      ));

      const descriptionContent = createElement(
        "div",
        "project-description-content"
      );

      text(description)
        .split(/\n\s*\n/)
        .map(paragraph => paragraph.trim())
        .filter(Boolean)
        .forEach(paragraph => {
          descriptionContent.appendChild(createElement(
            "p",
            "",
            paragraph.replace(/\s*\n\s*/g, " ")
          ));
        });

      section.appendChild(descriptionContent);
      mainBox.appendChild(section);
    }

    addStandalonePartners(mainBox, project);

    renderDetailLinks(mainBox, project);
    renderDetailAreas(mainBox, project);

    detail.appendChild(mainBox);
    root.appendChild(detail);
  }

  // Rendering dei partner nella scheda autonoma.
  function addStandalonePartners(container, project) {
    const partners = value(project, FIELD.partners);

    if (!partners) return;

    const items = text(partners)
      .split("|")
      .map(partner => partner.trim())
      .filter(Boolean);

    if (!items.length) return;

    const section = createElement(
      "section",
      "project-description-section"
    );

    section.appendChild(createElement(
      "h3",
      "",
      t("partners")
    ));

    const list = document.createElement("ul");

    items.forEach(partner => {
      const item = createElement("li", "");
      item.appendChild(createPartnerLink(partner));
      list.appendChild(item);
    });

    section.appendChild(list);
    container.appendChild(section);
  }


function renderDetailLogos(container, project) {
  const logos = project[FIELD.logos];

  if (!logos) return;

  let projectLogo = "";
  let partnerLogos = [];

  if (Array.isArray(logos)) {
    partnerLogos = logos;
  } else if (typeof logos === "object") {
    projectLogo = logos.progetto || "";
    partnerLogos = Array.isArray(logos.partner)
      ? logos.partner
      : [];
  }

  const section = createElement("div", "project-detail-logos");

  partnerLogos.forEach((path, index) => {
    if (!path) return;

    const image = document.createElement("img");
    image.src = path;
    image.alt = projectTitle(project) + " - partner " + (index + 1);
    image.loading = "lazy";

    section.appendChild(image);
  });

  if (projectLogo) {
    const image = document.createElement("img");
    image.className = "project-detail-main-logo";
    image.src = projectLogo;
    image.alt = projectTitle(project) + " - logo progetto";
    image.loading = "lazy";

    section.appendChild(image);
  }

  if (section.childElementCount) {
    container.appendChild(section);
  }
}


  // Rendering dei link come elenco puntato.
  function renderDetailLinks(container, project) {
    const links = value(project, FIELD.links);

    if (!links) return;

    const items = Array.isArray(links) ? links : [links];

    const section = createElement("div", "project-detail-links");

    section.appendChild(createElement(
      "h3",
      "",
      t("links")
    ));

    const list = document.createElement("ul");

    items.forEach(item => {
      const url = typeof item === "string" ? item : item.url;

      const label = typeof item === "string"
        ? item
        : (item.label || item.title || url);

      if (!url) return;

      try {
        const parsed = new URL(url, window.location.origin);

        if (!["http:", "https:"].includes(parsed.protocol)) return;

        const link = document.createElement("a");

        link.href = parsed.href;
        link.textContent = label;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const listItem = document.createElement("li");

        listItem.appendChild(link);
        list.appendChild(listItem);
      } catch {
        // Ignora link non validi.
      }
    });

    if (list.childElementCount) {
      section.appendChild(list);
      container.appendChild(section);
    }
  }

  function renderDetailAreas(container, project) {
    const areas = projectAreas(project);

    if (!areas.length) return;

    const section = createElement("div", "project-detail-areas");

    section.appendChild(createElement(
      "h3",
      "",
      t("thematic_area")
    ));

    areas.forEach(area => {
      section.appendChild(createElement(
        "span",
        "project-detail-area",
        area.label?.[state.language] || area.id
      ));
    });

    container.appendChild(section);
  }

  initialize();
})();
