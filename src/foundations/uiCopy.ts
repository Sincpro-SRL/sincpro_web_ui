import { type CopyOverride, copyStore } from "@sincpro/web-ui/foundations/copyStore";

/**
 * Chrome copy for the design system.
 *
 * The handbook rule: code is English; language is chosen at render. This
 * package must not bake product Spanish into buttons. English is the default
 * so a story still reads; the app installs the session's language once
 * (`installCopy(SPANISH_COPY)`), and `UiCopyProvider` changes a branch.
 *
 * Domain sentences (empty catalog, upload hint) stay out — those are the
 * product's catalogs, passed as props.
 *
 * The installed words are also what is not a component reads (`currentCopy`,
 * `currentCopyLocale`): a sentence built in a function, a month named by the
 * calendar. A provider does not change those — it is for a branch, not for the
 * session (see `catalog.tsx`).
 *
 * This module is the words and their store, WITHOUT `"use client"`: a formatter or a
 * server component reads them. Their React half — `UiCopyProvider`, `useUiCopy` — is
 * `copy.tsx`, built over this same store.
 */

/** One sentence for each unit of the calendar, where a hole for the unit would not agree with
 *  its article: «los últimos 3 meses», «las últimas 2 semanas». */
type PerCalendarUnit = Record<"day" | "week" | "month" | "quarter" | "year", string>;

export type UiCopy = {
  /** BCP-47 for `toLocaleString` and `Intl`. */
  locale: string;
  present: {
    rows: string;
    table: string;
    board: string;
    tiles: string;
    /** The sheet: the raw data, with the file's columns. */
    sheet: string;
    /** The one that SUMS: a hierarchy that ends in totals. */
    report: string;
    /** Two questions at once: buckets crossed by buckets. */
    pivot: string;
    calendar: string;
    gantt: string;
    timeline: string;
    compare: string;
    review: string;
    map: string;
    plan: string;
    queue: string;
    chart: string;
    group: string;
  };
  frame: {
    columns: string;
    show: string;
    series: string;
    column: string;
    empty: string;
    noSeries: string;
    required: string;
    optional: string;
    /** The columns panel, where the person arranges them: each control says its column. */
    showColumn: string;
    moveColumn: string;
    moveColumnHint: string;
    pinColumn: string;
    /** Said after widening from the keyboard: «Cliente: 240 píxeles». */
    columnWidth: string;
    resetColumns: string;
  };
  /** The keys that work on the screen (`KeyboardShortcuts`): its window, and what the ones each
   *  piece answers by itself do. */
  shortcuts: {
    title: string;
    /** Over the ones of the screen: save, next record, its actions. */
    here: string;
    none: string;
    /** Between two combinations that do the same: «Enter o F2». */
    or: string;
    /** This window itself. */
    show: string;
    editing: string;
    edit: string;
    nextCell: string;
    finish: string;
    undo: string;
    fill: string;
    move: string;
    photo: string;
    /** In a field of a number: a sum typed there, «1250 * 1,13». */
    number: string;
    sum: string;
    /** In the field of a record already chosen: the key that opens it. */
    chosen: string;
    openChosen: string;
    /** In a field of a date (`calendar.keys` are the letters). */
    date: string;
    nextDay: string;
    previousDay: string;
    monthStart: string;
    monthEnd: string;
  };
  selection: {
    /** The word beside how many are chosen, and beside a single one: «12 elegidos», «1 elegido». */
    chosen: string;
    chosenOne: string;
    clear: string;
    all: string;
    row: string;
    named: string;
    more: string;
    moreOf: string;
    /** «Elegir los 187 que coinciden»: the whole result, not the page. */
    allMatching: string;
    /** The check on a group's band: choosing every record of the group, «{name}» its value. */
    pile: string;
  };
  pager: {
    size: string;
    sizeHint: string;
    prev: string;
    next: string;
  };
  /** The floating action dock (`ActionDock`). */
  dock: {
    /** The toolbar's name, when the screen does not give one. */
    label: string;
    /** «Más»: the actions that did not fit. */
    more: string;
  };
  record: {
    prev: string;
    next: string;
    location: string;
    status: string;
    faces: string;
    /** @deprecated Not drawn since 2.4: the Save and Discard buttons already say it. Kept so
     *  a copy table written for an earlier version still type-checks. */
    unsaved: string;
    /** How many fields changed — the Save button's description, for a screen reader. */
    unsavedOne: string;
    unsavedMany: string;
    /** The floating pill's sentence when nobody counted the changes. */
    unsavedAny: string;
    save: string;
    saving: string;
    /** Said, briefly, once what was saved is saved. */
    saved: string;
    /** Saves this one and opens the next in its place (`dirty.onSaveAndNew`). */
    saveAndNew: string;
    discard: string;
    /** Read aloud next to a stage that failed: the red fill alone says nothing to a
     *  screen reader. */
    failed: string;
    /** The title of the list of the record's notices, opened from the rail. */
    notices: string;
    /** The rail's indicator: how many notices, singular and plural. */
    noticeOne: string;
    noticeMany: string;
    /** The accessible name of the band of what is wrong with the record. */
    blocking: string;
    /** The labels of the paper's last line (`Record.Audit`): the person and the moment are
     *  drawn beside them as values, so they are names, not sentences with holes. */
    created: string;
    updated: string;
  };
  shell: {
    modules: string;
    menus: string;
    close: string;
    notices: string;
    closeNotice: string;
    preview: string;
    previewTag: string;
    closePreview: string;
    account: string;
    openAsPanel: string;
    /** The button that opens the sidebar as a drawer on a phone. */
    openNavigation: string;
    /** The drawer's name: what a screen reader hears when it opens. */
    navigation: string;
    /** The way into the application's palette, in the sidebar or the bar. */
    search: string;
  };
  /** A guided tour (`Guide`). */
  guide: {
    /** The tour's name when the application gives none. */
    label: string;
    /** «2 de 5»: `{current}` and `{total}`. */
    progress: string;
    /** What a screen reader hears on each step: `{progress}` and `{title}`. */
    step: string;
    next: string;
    back: string;
    skip: string;
    /** The last step's button, in place of «next». */
    finish: string;
  };
  field: {
    drop: string;
    /** The drop zone's sentence when it takes several files at once. */
    dropMany: string;
    chooseFile: string;
    chooseFiles: string;
    /** The buttons beside the file a drop zone already holds. */
    changeFile: string;
    removeFile: string;
    /** A batch over the zone's `max`: `{max}` were taken out of `{count}`. */
    tooManyFiles: string;
    cancel: string;
    uploadProgress: string;
    fileUnreadable: string;
    tryAnother: string;
    /** The heading when what failed was not the file: it did not arrive. */
    fileNotSent: string;
    /** The same file once more, after a failure that was not the file's. */
    sendAgain: string;
    /** The word next to a required label. The asterisk is the mark; this is
     *  what a screen reader says, because a star is not a word. */
    required: string;
    /** Beside the label of a field that may stay empty, in the «settings» form style: there
     *  every row says what it asks, and the asterisk alone left the rest unsaid. */
    optional: string;
    /** The accessible name of the index of a form's sections («settings» style). */
    sections: string;
    /** The name of the button that opens a field's longer explanation. */
    help: string;
    /** What a field with no value says when it is read: an answer, not a blank. */
    unset: string;
    /** A list of checks read with nothing chosen. */
    none: string;
    /** Next to the label of a field whose value changed and is not saved yet. */
    changed: string;
    /** The eye button of a password: show it… */
    showSecret: string;
    /** …and hide it again. */
    hideSecret: string;
    /** Under a password while Caps Lock is on: the most common reason a right password fails. */
    capsLock: string;
    /** What a stored password says in read mode, for a screen reader: there is one, not which. */
    secretSet: string;
    /** Said after a link that leaves for another tab — a website, WhatsApp. */
    newTab: string;
    /** The unit after a duration: «8:30 h». */
    hours: string;
    /** The name of the unit (or currency) chooser inside a number field. */
    unit: string;
    /** The row of colours a colour field offers. */
    palette: string;
  };
  /** The choice controls: combo boxes, selects, suggestion lists. */
  choice: {
    /** What an open list says when what was typed matches nothing. */
    noResults: string;
    /** The name of a search box nobody labelled — no `Field`, no `aria-label`, no
     *  placeholder. A field a screen reader announces as «edit text» is a field nobody
     *  can find. */
    search: string;
  };
  search: {
    tools: string;
    /** The word drawn on the tools button when the bar has room: the start of `tools`, so
     *  what it shows is inside its name (WCAG 2.5.3). */
    toolsShort: string;
    /** The filters the list keeps one press away, under the bar. */
    quickFilters: string;
    /** The empty bar's sentence when it knows where it searches: `{fields}` is «cliente,
     *  número o estado». */
    placeholderFields: string;
    /** The name of the list of what the bar offers for what was typed. */
    suggestions: string;
    /** The name of the panel button once something is set: it shows the count, and what
     *  the button SHOWS has to be inside its name (WCAG 2.5.3) — `{label}` is `tools`. */
    toolsSetOne: string;
    toolsSetMany: string;
    editChip: string;
    editNamed: string;
    removeChip: string;
    removeFilter: string;
    removeGroup: string;
    and: string;
    or: string;
    /** What heads the grouping chips: «agrupado por». It does not carry the
     *  level inside because the levels are N and go as separate chips. */
    groupedBy: string;
    /** What heads the bracket of the cuts. */
    narrowedBy: string;
    /** The «+N» chip that unfolds the facets the bar folded away. */
    moreFacets: string;
    /** Folds them back. */
    fewerFacets: string;
    /** The × of the grouping chain: drops every level at once. */
    removeGrouping: string;
    /** The × at the end of the bar: drops every filter and level. */
    clearAll: string;
    /** Changing the conjunction between searches: all at once, or any. */
    switchJoin: string;
    /**
     * How searches are joined, in words and not in symbols.
     *
     * «Y» and «O» belong to whoever writes queries; «todas» and «cualquiera» belong to
     * whoever searches — and they are the same three the builder puts above a
     * group, so the bar and the tree say the same thing.
     */
    joins: { all: string; any: string; none: string };
    /** The negated group, which the builder knows how to show and the bar draws. */
    notWord: string;
    /** What a freshly opened node says, which has nothing inside yet: whatever
     *  is typed next lands there. Without this, an empty bracket reads as an
     *  error and not as an invitation. */
    landsHere: string;
    /** Closing the open node: whatever follows lands outside again. */
    closeGroup: string;
    /** The field's notice when what is missing is the value. */
    typeValue: string;
    /** Removing from the draft the field or comparison already chosen. */
    dropField: string;
    dropOp: string;
    /** Opening the builder with EVERYTHING the bar has set. */
    openBuilder: string;
    /** Opening the builder ON this condition. */
    openBuilderHere: string;
    /** The heading of each step of the question: against which field, with which
     *  comparison, against which value. Without it, a list of operators above
     *  one of fields are two identical lists that do not say what is being chosen. */
    askField: string;
    /** When `#` was typed: what follows is a field's name. */
    askAttribute: string;
    /** The set's own search over what was typed — every field it searches, at once — as it
     *  is offered («Buscar») and as the chip reads once put («Buscar «Globex»»). */
    literal: string;
    literalChip: string;
    askOp: string;
    /** The heading of a tree node: how the rules below are joined. */
    askJoin: string;
    /** What is said when the filter cannot be read as a tree: it is shown
     *  as is and editing continues in the JSON. */
    unreadable: string;
    askValue: string;
    /** How an already-made question reads: «el nombre · contiene · test». */
    condition: string;
    /** The comparison of a date against a period —«este mes»—, which is inside it and not
     *  between two dates: «Emitida está en este mes». */
    within: string;
    /** A value of the server's session, by its key: «user_id de la sesión». */
    fromSession: string;
    /** A value given when the filter runs, by its name: «el parámetro total». */
    parameter: string;
    /** The cut of a long phrase: a chip that does not fit in the bar says
     *  nothing, and the builder is there to see it whole. */
    andMore: string;
    /** A chip of values of ONE field: «Cliente: Andrés Pérez o Andrés Gutiérrez». */
    valuesChip: string;
    /** What a row that unfolds says it unfolds, after the field: «con «andres»». */
    unfoldHint: string;
    /** The ▸ of a row: show the records (or values) that match, and hide them again. */
    unfold: string;
    fold: string;
    /** While the records of a relation are being searched; when none matches; when the search
     *  could not be done. */
    searchingRecords: string;
    noRecords: string;
    recordsFailed: string;
    /** The last record of an unfolded relation: the chooser with the whole list. */
    moreRecords: string;
    /** The way into the builder — in the dropdown, under what is offered, and in the panel. */
    advanced: string;
    /** The keys of the dropdown, said once at its foot: each word goes beside its key, drawn
     *  the way this keyboard writes it. */
    keys: {
      move: string;
      put: string;
      open: string;
      complete: string;
      undo: string;
      panel: string;
      advanced: string;
    };
    /** The bar offers before anything is typed: what was searched lately, and by what. */
    recent: string;
    searchBy: string;
    /** A removed instance, said where it can be taken back. */
    removed: string;
    undo: string;
    /** A chip marked from the keyboard (← on the empty bar): what it is and what can be done. */
    chipMarked: string;
    /** The parts of a chip, each touched on its own. */
    editValue: string;
    changeOp: string;
    /** The box that narrows a long column of the panel. */
    findIn: string;
    placeholder: string;
    /** The titles of the three columns of the tools panel. */
    filters: string;
    groupBy: string;
    favorites: string;
  };
  failed: {
    operation: string;
    list: string;
    loading: string;
    /** The button that asks again after a list could not be read. */
    retry: string;
  };
  table: {
    /** Under an editable list: write a new record as one more row. */
    add: string;
    row: string;
    rows: string;
    yes: string;
    no: string;
    mean: string;
    min: string;
    max: string;
    distinct: string;
    /** The arrow at a row's start that opens what it holds under it (`detail`). */
    detail: string;
    /** Under a pile that holds its first page and counts them all: ask for the rest. */
    pileMore: string;
    /** The same, when whoever pages says how many one press brings: «Show 50 more of 49,950». */
    pileMoreOf: string;
    /** Under a short pile with no next page: what it shows of what it counts. */
    pileShown: string;
    /** After the last pile of a level that holds fewer piles than it counts. */
    pilesMoreOne?: string;
    pilesMore: string;
    /** The same, saying what one press brings: «Show 50 more groups of 760». */
    pilesMoreOf: string;
    /** After a short level with no next page: what it shows of the piles it counts. */
    pilesShown: string;
    /** The edge of a column's header, dragged. */
    widen: string;
    /** The arrow of a row that others hang from (`tree`), and how deep a row is — for whoever
     *  does not see the indentation. */
    branch: string;
    level: string;
  };
  menu: {
    empty: string;
  };
  /**
   * A list with nothing to show.
   *
   * It exists because declaring the notice is OPTIONAL and an empty list that did not
   * declare it drew nothing: a blank panel, no rows and no explanation,
   * that does not say whether there is nothing or the cut ate everything.
   *
   * What is declared always wins: «importá tus facturas» is better than any general
   * phrase, because it knows what can be done. This is what is said when nobody
   * knew what to say.
   */
  list: {
    empty: string;
    /** Empty BECAUSE OF THE CUT is another situation: content is not missing, a
     *  filter is in excess. Saying «todavía no hay nada» to someone who has one hundred eighty and
     *  mistyped a name is answering another question. */
    emptyFiltered: string;
    /** How many records an embedded list holds, on its one-line bar. Two keys and not
     *  one: «1 records» is wrong in every language this ships in. */
    countOne: string;
    count: string;
    /** A row's two ways in, named on their buttons: a look without leaving the list, and the
     *  record itself. */
    peek: string;
    open: string;
    /** Asked again while the rows stay: the name of the discreet bar over them. */
    refreshing: string;
  };
  /** The panel of everything around a record: its notices, its conversation and its
   *  history (`Activity`). */
  activity: {
    /** Who did something nobody did. It is an answer, not a blank. */
    bySystem: string;
    /** Opening and closing the full error. */
    more: string;
    less: string;
    /** The mark of a note that does not leave here, and what the mark explains. They go
     *  together because the word alone does not say what it implies. */
    internal: string;
    internalNote: string;
    /** Writing a note: what the way is called, and what its empty field says. */
    writeNote: string;
    notePlaceholder: string;
    /** Who receives what is written, and what is said when nobody does. */
    recipients: string;
    noRecipients: string;
    /** The empty field of a message that does go out. */
    messagePlaceholder: string;
    /** Nobody wrote yet, and nothing was logged yet: two different answers. */
    emptyMessages: string;
    emptyEvents: string;
    /** The panel's name, and what its fold and unfold buttons say about it. */
    title: string;
    open: string;
    fold: string;
    /** The parts of the timeline: what is true now, what people wrote, what the system
     *  logged. */
    alerts: string;
    conversation: string;
    history: string;
    /** The name of the history, under the notices. */
    viewTimeline: string;
    /** The notices beyond the first three, folded: «Ver 4 más». */
    moreAlerts: string;
    fewerAlerts: string;
    /** The timeline's filters: everything, or one kind of entry. */
    filters: string;
    filterAll: string;
    filterConversation: string;
    filterNotes: string;
    filterEvents: string;
    /** The day separators of the timeline that are not a date. */
    today: string;
    yesterday: string;
    /** A filter that leaves nothing. */
    emptyFilter: string;
    /** A field an edit left (or found) empty: a word, because «—» beside an arrow reads as a
     *  dash somebody typed. */
    empty: string;
    /** Said before the old and the new value of a change, for a screen reader: the strike and
     *  the weight carry it on screen. */
    before: string;
    after: string;
    /** An edit of many fields shows three; this opens the rest. `{count}` is all of them. */
    allChanges: string;
    /** A note in the timeline takes you to what it belongs to. `{owner}` is that field or
     *  line. */
    goTo: string;
    /** The composer's buttons. */
    send: string;
    sending: string;
    cancel: string;
    /** The name of the channel switch, above the open box. */
    channel: string;
    /** Throws the draft away. Shown only once there is one. */
    discard: string;
    /** The send button of a note: it does not leave, so it is not «Send». */
    logNote: string;
    /** What is planned on the record and not done yet — Odoo's scheduled activities. */
    planned: string;
    /** A plan whose day passed, and one due today. */
    overdue: string;
    dueToday: string;
    /** Closes a plan: it is done. */
    markDone: string;
    /** The messages kept at the top of the activity. */
    pinned: string;
    /** Consecutive changes of one person folded into one line: `{count}` and `{who}`. */
    foldedEvents: string;
    /** The same, when the system made them. */
    foldedEventsSystem: string;
    /** Opens and closes that fold. */
    showChanges: string;
    hideChanges: string;
  };
  /** Copying a value to the clipboard. */
  copyable: {
    label: string;
    done: string;
    /** Without a clipboard —insecure context, permission denied— it is said. */
    failed: string;
    /** The copy button of a field, named by the field: «Copiar «Cliente»». */
    field: string;
    /** A field with nothing in it: said, not a silent success. */
    empty: string;
    /** A key or a token: the button that shows it, the one that covers it again, and what a
     *  screen reader hears while it is covered. */
    uncover: string;
    cover: string;
    covered: string;
    /** On an error: copies the whole report (what it said, the detail, when, where). */
    report: string;
  };
  /** The rich-text editor: its toolbar, its link form, its list of people to mention. */
  richText: {
    toolbar: string;
    bold: string;
    italic: string;
    underline: string;
    strike: string;
    heading: string;
    subheading: string;
    bulletList: string;
    orderedList: string;
    quote: string;
    link: string;
    linkUrl: string;
    applyLink: string;
    removeLink: string;
    /** Said when the address is not a website, an email or a phone: what to write instead. */
    badLink: string;
    table: string;
    undo: string;
    redo: string;
    clear: string;
    /** The list that opens on «@»: people to mention. */
    mentions: string;
    noMatches: string;
    /** The button that adds a picture (`images`): chosen, pasted or dropped. */
    image: string;
    /** Said while the application stores the picture. */
    imageUploading: string;
    /** A failed upload, when the application did not say why. */
    imageFailed: string;
    /** The button and the form that add a video (`embeds`). */
    video: string;
    videoUrl: string;
    insertVideo: string;
    /** Said when the address is not a video of an allowed host. `{providers}` lists them. */
    badVideo: string;
    /** The player's name, for whoever cannot see it. `{provider}` is the host. */
    videoTitle: string;
  };
  /** Sorting, when the presentation has no headers to click on. */
  sorting: {
    label: string;
    by: string;
    asc: string;
    desc: string;
    clear: string;
    /** On a sortable header: how to add it as a tie-breaker instead of replacing the order. */
    addHint: string;
    /** What a tie-breaker header says of itself: «sort 2, descending». */
    place: string;
    /** Adds one more criterion at the end of the order. */
    add: string;
    /** Where the criteria are listed when there are none: the rows go as they came. */
    none: string;
    /** The direction button of a criterion, named by its field. */
    flip: string;
    /** Takes one criterion out, named by its field. */
    remove: string;
    /** The handle a criterion is dragged by, named by its field. */
    move: string;
    /** The trigger with more than one criterion: «Fecha +2». */
    more: string;
    /** The second and later criteria: they only decide between rows the first leaves equal. */
    then: string;
  };
  /** The RELATIVE date cuts. A window is said whole for each unit, one and several apart,
   *  because «1 mes» and «3 meses» are not solved with an `s` in every
   *  language, and an interface that says «3 mes» reads like a draft. */
  dates: {
    /** A window of whole units before the current one, by its unit: «los últimos {count}
     *  meses», «las últimas {count} semanas» — the article agrees with the unit, and no
     *  template with the unit in a hole can. */
    lastUnits: PerCalendarUnit;
    /** The same, after the current one: «los próximos {count} días». */
    nextUnits: PerCalendarUnit;
    /** A window that also holds the running unit: «{window} y {current}». */
    withCurrent: string;
    /** Where a calendar unit begins: «el comienzo del mes». */
    startOf: PerCalendarUnit;
    /** @deprecated Nothing reads it: a window is said by its unit, `lastUnits`. */
    last: string;
    /** @deprecated Nothing reads it: `Intl` says «el mes pasado». */
    prior: string;
    day: string;
    week: string;
    month: string;
    quarter: string;
    year: string;
    /** @deprecated Nothing reads the plurals: a window of several is said whole, `lastUnits`. */
    days: string;
    /** @deprecated As `days`. */
    weeks: string;
    /** @deprecated As `days`. */
    months: string;
    /** @deprecated As `days`. */
    quarters: string;
    /** @deprecated As `days`. */
    years: string;
  };
  /**
   * The two calendar pieces that no language names on its own.
   *
   * The months and the days of the week are said by `Intl` with this same `locale`,
   * so they are not here: a table of twelve months in two languages is a table
   * that has to be written again for the third. The week and the quarter are,
   * because «W38» is not a word anywhere.
   *
   * `OfYear` is the variant that stands alone, when there is no year above that
   * already said it.
   */
  calendar: {
    week: string;
    /** A week under a chart's tick, where «Semana 12» does not fit: «S12». */
    weekShort: string;
    weekOfYear: string;
    quarter: string;
    quarterOfYear: string;
    /** The calendar's «go to today» button: its word and its name are the same. */
    today: string;
    /** `MonthPicker` with nothing chosen, the two arrows of its year, and the year itself —
     *  the button that takes the twelve months. */
    chooseMonth: string;
    /** Heard on the current month, which the eye tells by its border. */
    thisMonth: string;
    previousYear: string;
    nextYear: string;
    wholeYear: string;
    /** The letter that writes each day in a date field, in lower case: «h» is «hoy». */
    keys: { today: string; monthStart: string; monthEnd: string };
  };
  /**
   * WHAT AN OPERATOR IS CALLED for whoever reads it.
   *
   * It is here and not in the filter builder because both speak it: the
   * bar offers «contiene» when building a question and the tree draws it when
   * showing it. Two tables would mean the same comparison being called two ways on
   * the same screen.
   *
   * An operator the server adds that is not here is drawn with its
   * SYMBOL, it does not disappear: seeing it raw is a label missing, and not seeing it is
   * a question that cannot be asked.
   */
  ops: Record<string, string>;
  /** «Agrupar por», which is a LIST of levels and not an option. */
  grouping: {
    label: string;
    /** When no level is set. */
    none: string;
    add: string;
    remove: string;
    up: string;
    down: string;
    clear: string;
    /** The cut of a date level: day, week, month, year. */
    grain: string;
  };
  editable: {
    add: string;
    /** The spreadsheet's: a row — not a document's line. */
    addRow: string;
    empty: string;
    remove: string;
    /** The grip that changes a row's place (`EditableTable onReorder`). */
    reorder: string;
    reorderHint: string;
  };
  /** Reading again what is on screen, by hand or every so often (`ReloadControl`). */
  reload: {
    now: string;
    /** The menu of intervals. */
    menu: string;
    off: string;
    /** `{count}` seconds, `{count}` minutes. */
    seconds: string;
    minutes: string;
    /** The state of a control that waits, `{reason}` the screen's: «unsaved changes». */
    paused: string;
  };
  picker: {
    placeholder: string;
    empty: string;
    search: string;
    loading: string;
    more: string;
    refine: string;
    open: string;
    browseAll: string;
    /** The option that creates a record from the typed text. `{name}` is that text. */
    create: string;
    /** The option that opens the full form of a new record, with the typed text as its name. */
    createAndEdit: string;
    /** Why an option whose name does not match is listed: the hidden code it matched. */
    matched: string;
    /** The quiet row at the end of a list that is fetching its next page. */
    loadingMore: string;
    /** Where a many2one's record opens (`OpenTarget`), on its buttons and its menu. */
    openIn: { modal: string; peek: string; page: string; side: string; window: string };
    openMore: string;
    /** The button that empties the choice, when the field may be empty (`Picker clearable`). */
    clear: string;
  };
  cell: {
    missing: string;
    empty: string;
    emptyBin: string;
  };
  time: {
    justNow: string;
    invalid: string;
    noDate: string;
  };
  dialog: {
    expand: string;
    /** The wizard's own buttons: leave, go back, go on, end — and what the main
     *  button says while the last step is being done. */
    cancel: string;
    back: string;
    next: string;
    finish: string;
    busy: string;
  };
  /** A multi-step operation done in one sitting (`StepFlow`): where you are, what is left,
   *  and its own buttons. */
  stepFlow: {
    /** The accessible name of the strip of steps. */
    steps: string;
    /** Over the step's title: «Step 2 of 3». */
    position: string;
    /** A `SetupCard`'s step with its name: «Step 1 of 2 · Connect Slack». */
    where: string;
    /** Read by the live region on every move: `{position}` is the line above, `{title}`
     *  the step's. */
    announce: string;
    /** The state of a step on the strip, said to a screen reader — never only a colour. */
    done: string;
    pending: string;
    cancel: string;
    back: string;
    next: string;
    finish: string;
    /** Read by the live region while the operation runs. */
    working: string;
  };
  report: {
    open: string;
    close: string;
    /** The header of the first column, which is read aloud and not
     *  drawn: without it, a screen reader announces a column with no name. */
    concept: string;
    actual?: string;
    projected?: string;
    /** The line that closes a report built from the piles: what all of them add up to. */
    total: string;
  };
  /**
   * THE BUILDER of criteria: the words of its sections and its controls.
   *
   * They are here and not inside the component for the same reason as the bar's:
   * a file that draws is not the place where the product's language is
   * decided, and with the text inside, changing it means touching the one that builds the question.
   */
  builder: {
    /** The titles of each section, in the order they are read. */
    filter: string;
    order: string;
    groupBy: string;
    totals: string;
    filterPiles: string;
    pileOrder: string;
    pilePage: string;
    fields: string;
    /** What is said when a section has nothing set: what happens
     *  then. «Vacío» does not say whether it does not sort or sorts by something. */
    noOrder: string;
    noGrouping: string;
    noTotals: string;
    noPileOrder: string;
    allFields: string;
    someFields: string;
    /** The «+» buttons that open the list of what can still be chosen. */
    addOrder: string;
    addGroup: string;
    addPileOrder: string;
    /** What a chip does when touched, in its `title`. */
    ascending: string;
    descending: string;
    flip: string;
    changeGrain: string;
    /** Removing, one per kind: the `aria-label` has to say what is removed. */
    dropOrder: string;
    dropTotal: string;
    /** The name of a total's function select: «how "{name}" is computed». */
    totalFunction: string;
    /** The name of a total's field select: «field of "{name}"». */
    totalField: string;
    /** The name of the select that picks what the piles are ordered by. */
    pileOrderField: string;
    /** The name of the select that picks the piles' order direction. */
    pileOrderDirection: string;
    dropRule: string;
    dropGroup: string;
    /** Adding, in the condition tree. */
    addRule: string;
    addNested: string;
    /** What explains a section that is not understood on its own. */
    pilesNote: string;
    pilePageNote: string;
    limitPiles: string;
    /** The names of a rule's two choices — the field it asks about, and how it compares. */
    ruleField: string;
    ruleOperator: string;
    noValue: string;
    /** The value of a rule, when it is chosen and not written: an enum's word, a record. */
    ruleValue: string;
    /** The × of a value the server reads, which leaves a box to write one in. The chip's own
     *  words follow it: «Escribir un valor en lugar de hoy». */
    replaceValue: string;
    chooseValue: string;
    from: string;
    to: string;
    value: string;
    /** The JSON editor and the footer buttons. */
    json: string;
    jsonFilter: string;
    invalidJson: string;
    /** The code editor: what it is called when nobody named it, and the
     *  button that tidies what was written. */
    editor: string;
    format: string;
    notCriteria: string;
    notFilter: string;
    apply: string;
    add: string;
    cancel: string;
    /** The name a total travels under, next to its select. */
    totalAs: string;
    addTotal: string;
    /** Removing one sort or one grouping level: the label names which one. */
    dropOrderBy: string;
    dropLevel: string;
  };
  /** The two-axis grid. */
  pivot: {
    /** The edge: the row and the column that fold everything. */
    total: string;
    /** The count, which is what a pivot measures when nobody asked for anything else. */
    rows: string;
    /** Opening a crossing: which rows fell there. */
    open: string;
    /** The pivot's own controls (`PivotExplorer`). */
    measures: string;
    rowsAxis: string;
    columnsAxis: string;
    addLevel: string;
    removeLevel: string;
    swap: string;
    download: string;
    fromSearch: string;
  };
  /** The chart of a set (`Chart`, `ChartExplorer`): Odoo's graph view. */
  chart: {
    /** The count of rows, offered as a measure. */
    count: string;
    /** The tail gathered into one bar or slice. */
    rest: string;
    empty: string;
    /** A pie cannot draw a negative part. */
    pieNegative: string;
    /** Series (or slices) left out because the measure does not add up. */
    hidden: string;
    kind: string;
    bar: string;
    line: string;
    area: string;
    pie: string;
    measure: string;
    categoriesAxis: string;
    seriesAxis: string;
    stacked: string;
    cumulative: string;
    ascending: string;
    descending: string;
    /** A legend entry is a toggle: it hides or shows its series. */
    hideSeries: string;
    showSeries: string;
    /** What a press on a bar, a point or a slice does. */
    open: string;
    /** The measures a frame offers for each numeric column. */
    sumOf: string;
    averageOf: string;
    /** The tooltip of a comparison: now against before, as a change. */
    change: string;
    /** The toggle that draws the previous period: «Comparar con {name}». */
    compareWith: string;
    /** The measure menu's label with more than one on: «importe +1». */
    moreMeasures: string;
    /** A metric's change, against a named period: «vs 2025». */
    against: string;
  };
  /** A person as a value: who is not there, and the ways to reach who is. */
  person: {
    unassigned: string;
    email: string;
    call: string;
    whatsapp: string;
  };
  /** A form that repeats inside a form: the contacts of a customer. */
  formList: {
    add: string;
    empty: string;
    /** One with no name yet. `{number}` is its place. */
    untitled: string;
    /** `{name}` is the one. */
    up: string;
    down: string;
    remove: string;
  };
  /** What has to be corrected, together. `{count}` is how many. */
  formProblems: { one: string; many: string };
  /** What pays and what it pays (`Settlement`): one amount over several things — a payment over
   *  invoices, a freight over lines. */
  settlement: {
    /** Under the document the reader is on. */
    here: string;
    total: string;
    /** What was paid and settles nothing yet. */
    left: string;
    /** What the payments did not cover. */
    due: string;
    /** Under a page of documents: `{count}` is how many are not drawn. */
    more: string;
  };
  allocation: {
    /** `{amount}` is what is spread. */
    label: string;
    amount: string;
    left: string;
    /** More was given than there is. */
    over: string;
    inOrder: string;
    byWeight: string;
    clear: string;
    item: string;
    limit: string;
    given: string;
    after: string;
    /** One row over its own `{limit}`. */
    overLimit: string;
    /** Nothing is left owed of this one. */
    closed: string;
    whole: string;
    /** `{name}` is the thing. */
    wholeOf: string;
  };
  /** The sub-list of lines inside a record: the lines of an order, of an entry. */
  lines: {
    add: string;
    search: string;
    edit: string;
    remove: string;
    /** A record with no lines yet: said, not a blank box. */
    empty: string;
    /** Closing the line being edited. */
    done: string;
    /** Sections and notes among the lines (Odoo's `display_type`). */
    addSection: string;
    addNote: string;
    /** The names of their text field, for a screen reader. */
    section: string;
    note: string;
  };
  /** `LineItems`, beyond the `lines` keys: counting, the editor of a new line, removing. */
  lineItems: {
    /** How many lines, singular and plural. */
    one: string;
    many: string;
    /** While searching: how many of all of them match. */
    shown: string;
    /** The title of the editor for a line that does not exist yet. */
    newLine: string;
    /** The search found nothing — said, with what was searched. */
    noMatch: string;
    /** The notice after a removal, and its way back. */
    removed: string;
    undo: string;
    /** The accessible name of the lines table. */
    table: string;
  };
  /** The stars of `Priority`. */
  priority: {
    label: string;
    level: string;
    none: string;
  };
  /** The board by stages (`BoardColumns`). */
  board: {
    /** A board tile that could not be read. `{title}` is the tile's. */
    tileFailed: string;
    /** The board's own reading (its headline numbers) failed. */
    failed: string;
    /** A stat tile whose figure has nothing to be computed from — no messages, so no share of
     *  clean ones. Said in words: «—» there reads as a broken tile. */
    noData: string;
    emptyLane: string;
    moveHint: string;
    moved: string;
    quickCreate: string;
    quickPlaceholder: string;
    fold: string;
    unfold: string;
    addColumn: string;
    addColumnPlaceholder: string;
  };
  /** How long something has been waiting (`Elapsed`, a card's `elapsed`). */
  elapsed: {
    /** Read before the figure by a screen reader: «Esperando 4:05». */
    label: string;
    /** The figure's title. `{time}` is «4:05». */
    waiting: string;
  };
  /** A quantity with «−» and «+» (`Stepper`). The unit goes after: «Sumar uno: Capuchino». */
  stepper: {
    label: string;
    decrease: string;
    increase: string;
    /** «−» at the minimum, when it takes the line away. */
    remove: string;
  };
  /** An offer's plans (`PlanCard`). */
  plans: {
    /** The tag on the plan the person is on. */
    current: string;
    /** Said before a feature, for a screen reader: the icon says it to the eye. */
    included: string;
    excluded: string;
    /** Where the price goes when there is none. */
    onRequest: string;
  };
  /** The two ends of a `RangeSlider`, each thumb's own name after the field's. */
  range: {
    min: string;
    max: string;
  };
  /** A price as a shelf says it (`Price`). Each figure is named for a screen reader. */
  price: {
    now: string;
    before: string;
    /** What a price of zero says. */
    free: string;
    /** Between the price and its unit — «Bs 120,00 por mes» — said, not drawn. */
    per: string;
    /** The discount tag's title. `{percent}` is the whole number. */
    off: string;
  };
  /** Stars for how good (`Rating`). */
  rating: {
    label: string;
    /** `{value}` is «4,5», `{max}` is 5. */
    average: string;
    /** `{count}` opinions, already written in the locale — and the one for a single one. */
    count: string;
    countOne: string;
    none: string;
    /** Each star of the question: «3 de 5 estrellas». */
    stars: string;
  };
  /** The images of one thing (`Gallery`, `Lightbox`). */
  gallery: {
    label: string;
    /** What assistive technology calls the group. */
    roledescription: string;
    previous: string;
    next: string;
    /** `{index}` of `{total}`. */
    position: string;
    open: string;
    /** The same button over a video. */
    play: string;
    close: string;
    empty: string;
  };
  /** Slides that turn (`Carousel`). */
  carousel: {
    roledescription: string;
    slide: string;
    /** `{index}` of `{total}`. */
    position: string;
    previous: string;
    next: string;
    /** `{index}`: the dot that goes there. */
    goTo: string;
    pause: string;
    play: string;
  };
  /** Items that pass by themselves (`Ribbon`). */
  ribbon: {
    pause: string;
    play: string;
  };
  /** A person's stories (`StoryBar`, `StoryViewer`). */
  stories: {
    label: string;
    /** `{name}`: the ring that opens them. */
    open: string;
    seen: string;
    unseen: string;
    /** `{name}`: the viewer's name. */
    viewer: string;
    /** `{index}` of `{total}`. */
    position: string;
    previous: string;
    next: string;
    pause: string;
    play: string;
    close: string;
  };
  /** The notification centre (`NotificationPanel`); the rest of its words are `inbox`'s. */
  notifications: {
    today: string;
    before: string;
    more: string;
  };
  /** A portal's side menu (`PortalNav`). */
  portalNav: {
    label: string;
  };
  /** The places of an application on a phone (`NavigationTiles`, `BottomBar`). */
  navigation: {
    /** Said before the folder it leaves: «Volver: Pagos y cuotas». */
    back: string;
    /** The last button of the bar, which opens every place. */
    menu: string;
  };
  /** The notifications (`Inbox`, `InboxList`). */
  inbox: {
    label: string;
    unread: string;
    /** Beside the title: «3 sin leer». */
    unreadCount: string;
    markAllRead: string;
    seeAll: string;
    empty: string;
  };
  /** A finished operation, said big (`Outcome`). */
  outcome: {
    /** Read before the figure: «Tu número: 118». */
    figure: string;
  };
  /** A self-service frame (`KioskFrame`). */
  kiosk: {
    /** The button that brings the content down to a seated person's reach. */
    reach: string;
    reachOff: string;
    /** The attract screen's call, when the application gives none. */
    start: string;
  };
  /** The on-screen number pad of a till or a kiosk (`Keypad`). */
  keypad: {
    /** The pad's name when nothing names it. */
    label: string;
    backspace: string;
    clear: string;
    decimal: string;
    sign: string;
  };
  /** A timeline of records and its toolbar (`RecordTimeline`, `TimelineToolbar`). */
  timeline: {
    prev: string;
    next: string;
    today: string;
    goTo: string;
    zoom: string;
    zoomIn: string;
    zoomOut: string;
    fullscreen: string;
    exitFullscreen: string;
    scale: string;
    scales: { day: string; week: string; month: string; year: string };
    moveHint: string;
    /** Added to the name of a bar that overlaps another one of its row. */
    clash: string;
    moved: string;
    create: string;
  };
  /** Odoo's kanban state — the traffic light on a card (`KanbanState`). */
  kanbanState: {
    label: string;
    normal: string;
    done: string;
    blocked: string;
  };
  /** The planned activities of a record, on its card (`ActivityBadge`). */
  activityState: {
    none: string;
    overdue: string;
    today: string;
    planned: string;
  };
  /** A field that points to another record: going there, and pointing nowhere. */
  relation: {
    open: string;
    /** No record chosen. It is an answer, not a hole. */
    none: string;
  };
  /** The floating summary of a related record, opened next to its link. */
  relationCard: {
    /** The name of the button that opens it, and of the card. `{name}` is the record. */
    summary: string;
  };
  /** The money summary of a document once something is applied against it. */
  totals: {
    /** Read, not shown, before a deducted amount: «Pagado el 12/10/2026, menos Bs. 100». */
    less: string;
    /** The name of a deduction's `i`. `{label}` is the deduction — «Pagado el 12/10/2026». */
    details: string;
    /** Go to the applied record, from its detail. */
    open: string;
    /** Take a deduction back off the document, from its detail. */
    unlink: string;
    /** The title of what could still be applied. */
    credits: string;
    /** The visible word on each available credit's button. */
    apply: string;
    /** Its accessible name, which says WHICH. `{label}` is the credit — «NC/2026/0012». */
    applyCredit: string;
  };
  /** Changing a value where it is drawn: one more tag of a many2many, one cell of a list. */
  inlineEdit: {
    /** The inline input of a tags field, while it holds no tag yet. */
    addTag: string;
    /** The option that creates a tag from the typed text. `{name}` is that text. */
    createTag: string;
    /** The accessible name of an editable cell. `{column}` is the column's header. */
    editCell: string;
  };
  /** The files of a record (`Attachments`): listing, adding, removing and their states. */
  attachments: {
    /** The accessible name of the list. */
    label: string;
    /** An empty list in read mode. */
    empty: string;
    /** The drop zone's sentence when there is no file yet… */
    emptyAdd: string;
    /** …and when there already are some. */
    add: string;
    download: string;
    remove: string;
    /** The notice after removing. `{name}` is the file. */
    removed: string;
    undo: string;
    /** The name of an upload's progress bar. `{name}` is the file. */
    uploading: string;
    cancelUpload: string;
    /** A failed upload, when the server did not say why. */
    failed: string;
    retry: string;
    /** The name of a `FileList` that has no title of its own. */
    files: string;
    /** Every file of a `FileList` at once (`onDownloadAll`). */
    downloadAll: string;
    /** A download by code (`onDownload`) failed. `{name}` is the file. */
    downloadFailed: string;
  };
  /** The field picker that walks relations: «Líneas > Impuestos > Monto». */
  fieldPath: {
    /** What kind each field is, beside its mark (`fieldKind`): «Número», «Fecha». */
    kind: {
      number: string;
      text: string;
      choice: string;
      date: string;
      datetime: string;
      boolean: string;
      record: string;
      records: string;
      object: string;
    };
    /** The trigger with nothing chosen. */
    choose: string;
    search: string;
    back: string;
    loading: string;
    failed: string;
    failedHint: string;
    empty: string;
    /** The first option inside a relation: choosing the relation itself. `{label}`. */
    self: string;
    /** Said after a relation's name: pressing it shows its fields. */
    opens: string;
    /** Add a column or a grouping level from a related field. */
    addColumn: string;
    addLevel: string;
    /** How many of the records reached through a to-many relation must match. */
    match: { label: string; any: string; none: string; all: string };
    /** A filter through a relation said in words. `{relation}` and `{inner}`. */
    say: { any: string; none: string; all: string; one: string };
  };
  /** The file preview a person opens from a file: the kind decides the renderer. */
  preview: {
    label: string;
    download: string;
    /** No renderer for this kind: said, with the download still there. */
    unsupported: string;
    loading: string;
    /** The renderer failed. The technical text goes in the error report. */
    failed: string;
    /** `{page}` and `{total}`. */
    page: string;
    previousPage: string;
    nextPage: string;
    /** From one of a record's files to the next, in the window that shows them. */
    previousFile: string;
    nextFile: string;
    /** The bar over a PDF: pages, zoom, fit, rotate. */
    tools: string;
    /** The bar over a photo: zoom, whole, actual size, rotate. */
    imageTools: string;
    zoomIn: string;
    zoomOut: string;
    /** `{percent}` is the zoom, already a whole number. */
    zoom: string;
    fitWidth: string;
    fitPage: string;
    rotate: string;
    fit: string;
    actualSize: string;
    /** `{size}` is the file size, already written for the locale. */
    kind: {
      image: string;
      pdf: string;
      text: string;
      markdown: string;
      video: string;
      audio: string;
      office: string;
      other: string;
    };
    /** The Office card's heading, one per family: the word says which program. */
    office: { doc: string; sheet: string; slides: string };
    /** Under it: why there is no drawing, and what to do. */
    officeSentence: string;
    /** Opens the file in a tab of its own. */
    open: string;
  };
  /** A recording a team works on (`MediaPlayer`): its moments and its transcript. */
  player: {
    /** `{seconds}` is how many. */
    back: string;
    forward: string;
    speed: string;
    moments: string;
    transcript: string;
    /** The button of a minute. `{time}` is it, as a clock. */
    goTo: string;
    /** Names the minute being heard. `{time}` is it. */
    noteAt: string;
    notePlaceholder: string;
    saveNote: string;
    cancelNote: string;
    /** What was written stays: the application did not store it. */
    noteFailed: string;
    /** `{name}` is what the moment says. */
    removeMoment: string;
    removeFailed: string;
    /** Takes the transcript back to what is being heard, after reading another part. */
    follow: string;
  };
  /** The camera (`CameraCapture`, `DropZone camera`). */
  camera: {
    /** The buttons that open it. */
    open: string;
    openVideo: string;
    label: string;
    /** What the camera sees, and what was taken. */
    live: string;
    review: string;
    starting: string;
    /** Photo or video. The words also name the file: «Foto 2026-12-24 15.32.07.jpg». */
    mode: string;
    photo: string;
    video: string;
    take: string;
    record: string;
    stop: string;
    /** `{time}` of `{limit}`. */
    recording: string;
    usePhoto: string;
    useVideo: string;
    retake: string;
    switch: string;
    close: string;
    unavailable: string;
    /** Why there is no camera: refused, none, in another program's hands, or a page without
     *  `https`. */
    denied: string;
    missing: string;
    busy: string;
    insecure: string;
    /** A video on a device with no microphone, or with it refused. */
    silent: string;
    again: string;
  };
  /** A voice note recorded in a field or among the files of a record (`VoiceCapture`). */
  microphone: {
    /** The button that opens it, and records. */
    open: string;
    label: string;
    starting: string;
    /** `{time}` of `{limit}`. */
    recording: string;
    /** Three seconds without hearing anybody. */
    quiet: string;
    stop: string;
    review: string;
    use: string;
    retake: string;
    close: string;
    /** It also names the file: «Nota de voz 2026-12-24 15.32.07.webm». */
    voice: string;
    unavailable: string;
    denied: string;
    missing: string;
    busy: string;
    insecure: string;
    again: string;
  };
  /** Codes read with the camera, a scanner or the keyboard. */
  scan: {
    label: string;
    /** Before the first one: with a camera, and without. */
    aim: string;
    type: string;
    /** This browser reads no codes. */
    unsupported: string;
    /** The box for a label that is torn. */
    typed: string;
    add: string;
    /** What the application had to look up did not arrive. */
    failed: string;
    /** `{code}` was read and what it is has not come yet. */
    looking: string;
  };
  /** A conversation: the thread of messages and the composer under it. */
  chat: {
    thread: string;
    empty: string;
    loadOlder: string;
    loadingOlder: string;
    jumpLatest: string;
    today: string;
    yesterday: string;
    /** The composer's accessible name and its placeholder. */
    composer: string;
    placeholder: string;
    send: string;
    /** `{count}` is the number of unread messages. */
    unread: string;
    conversations: string;
    newMessages: string;
    /** A message that is written but not yet confirmed by the server. */
    sending: string;
    /** The button that opens the emoji, next to the box. */
    emoji: string;
    /** The button that adds a reaction under a message. */
    react: string;
    /** One reaction as a screen reader hears it. `{emoji}` is the character, `{count}` how many. */
    reaction: string;
    /** The quote above a message that answers another. `{author}` wrote `{excerpt}`. */
    replyTo: string;
    /** The button under a message that starts an answer to it. */
    reply: string;
    /** Dismisses the quote sitting above the box. */
    cancelReply: string;
    /** Beside the time of a message that was changed after it was sent. */
    edited: string;
    /** Where a deleted message was. */
    deleted: string;
    /** The notice after deleting one, with «Undo». */
    deletedNotice: string;
    undo: string;
    edit: string;
    /** The box that edits a message in place. */
    editLabel: string;
    save: string;
    cancel: string;
    delete: string;
    copyText: string;
    pin: string;
    unpin: string;
    pinned: string;
    /** The ⋯ of a message. */
    more: string;
    /** The actions that float over a message. `{author}` wrote it. */
    actionsOf: string;
    failed: string;
    retry: string;
    /** The other side saw it. */
    read: string;
    replyInThread: string;
    threadOne: string;
    /** `{count}` answers. */
    threadMany: string;
    /** `{when}` is relative: «hace 2 h». */
    threadLast: string;
    /** The title of a thread panel. */
    threadTitle: string;
    closeThread: string;
    hideThread: string;
    resolved: string;
    resolve: string;
    reopen: string;
    /** The box under a thread's answer that also posts it in the conversation. */
    alsoSend: string;
    /** The rule before the first unread message. */
    unreadRule: string;
    /** The button that takes you down, when messages arrived meanwhile. */
    jumpLatestCount: string;
    typingOne: string;
    typingTwo: string;
    typingMany: string;
    attach: string;
    /** `{name}` of a file or a block in the draft. */
    remove: string;
    /** While files are dragged over the composer. */
    dropFiles: string;
    /** `{max}` files at most. */
    tooManyFiles: string;
    record: string;
    /** `{time}` elapsed. */
    recording: string;
    stopRecording: string;
    cancelRecording: string;
    micDenied: string;
    voiceNote: string;
    play: string;
    pause: string;
    /** `{rate}` such as «1.5×». */
    speed: string;
    /** `{current}` of `{total}`, both as clocks. */
    position: string;
    transcript: string;
    showTranscript: string;
    hideTranscript: string;
    transcriptAuto: string;
    video: string;
    /** The «+» of the composer: what the application lets you put in a message. */
    addToMessage: string;
    /** The list «/» opens. */
    commands: string;
    approve: string;
    reject: string;
    approvalPending: string;
    approvedBy: string;
    rejectedBy: string;
    approved: string;
    rejected: string;
    join: string;
    live: string;
    ended: string;
    cancelled: string;
    going: string;
    notGoing: string;
    allDay: string;
    /** `{title}` of a record's card. */
    openRecord: string;
    /** A template's list of choices, when it names no button of its own. */
    templateOptions: string;
    /** The fields and the preview of `TemplateForm`, and how many blanks are left. */
    templateFields: string;
    templatePreview: string;
    templateMissingOne: string;
    templateMissingMany: string;
    /** A conversation's unsent words, in the list: «Borrador: …». */
    draft: string;
  };
  /** A canvas of nodes and connections (a diagram, a flow). */
  canvas: {
    label: string;
    zoomIn: string;
    zoomOut: string;
    fit: string;
    readOnly: string;
  };
  /** The theme switch: the three choices an app offers for the palette. */
  theme: {
    /** The name of the control — what a screen reader says for the group. */
    label: string;
    system: string;
    light: string;
    dark: string;
  };
  /** A hierarchy of records — a chart of accounts, product categories, locations. */
  tree: {
    /** What an empty tree says, unless the screen says something closer to its domain. */
    empty: string;
  };
  /** The assistant acting inside a screen: what it suggests, what it proposes to change,
   *  what it set, and what it is still working on. */
  assist: {
    /** The assistant's name as people see it. A product renames it here: «Sincpro IA». */
    assistant: string;
    /** The verb after the name, before the suggested value: «Asistente sugiere 30 días». */
    suggests: string;
    /** The accessible name of a suggestion. */
    suggestion: string;
    /** What the suggestion or the change comes from, before its link. */
    source: string;
    accept: string;
    /** The accessible name of the × of a suggestion. */
    dismiss: string;
    /** The notice after accepting, without and with the field's name. */
    accepted: string;
    acceptedIn: string;
    undo: string;
    /** The pending state when the screen does not say what the assistant is doing. */
    working: string;
    cancel: string;
    /** The marker next to a value the assistant set: its tooltip and its card's title. */
    madeBy: string;
    /** Who accepted what the assistant proposed. `{name}` is the person. */
    acceptedBy: string;
    /** The default title of a review of proposed changes. */
    review: string;
    applyOne: string;
    applyMany: string;
    discard: string;
    /** The check that chooses every change at once. */
    all: string;
    /** How many of the proposed changes are chosen. */
    chosen: string;
    /** Why «Apply» is off. */
    noneChosen: string;
    /** The notice after applying changes nobody's assistant proposed. */
    savedOne: string;
    savedMany: string;
    /** The notice after applying, singular and plural. */
    appliedOne: string;
    appliedMany: string;
    /** The kind of a change, written, so it never rests on color alone. */
    added: string;
    removed: string;
    changed: string;
    /** Read between the two values of a change: «de 15 días a 30 días». Visually an arrow. */
    from: string;
    to: string;
    /** A value that was empty before the change. */
    empty: string;
  };
  /** The media controls: an image chosen and cropped (`ImageInput`), a signature drawn or
   *  typed (`SignatureInput`). */
  media: {
    /** What the empty image zone says. */
    dropImage: string;
    chooseImage: string;
    changeImage: string;
    removeImage: string;
    /** A file that is not an image: what to choose instead. */
    notImage: string;
    /** The name of the crop area, and how it is moved from the keyboard. */
    crop: string;
    cropHelp: string;
    zoomIn: string;
    zoomOut: string;
    applyCrop: string;
    cancel: string;
    /** The name of the drawing pad, and what to do there. */
    signaturePad: string;
    signatureHelp: string;
    clear: string;
    /** The way in for whoever cannot draw: type the name, and it is written as the signature. */
    typeName: string;
    drawInstead: string;
    /** The label of the box the name is typed in. */
    typedName: string;
    /** The image of a signature, when the form does not say whose it is. */
    signature: string;
  };
  compare: {
    partial: string;
    needSelection: string;
    needTwo: string;
    tooMany: string;
    onlyDiff: string;
    pin: string;
    pinned: string;
    unpin: string;
    peek: string;
    open: string;
    field: string;
    differs: string;
    best: string;
    noDiff: string;
    matrix: string;
    line: string;
    cell: string;
    count: string;
  };
  review: {
    empty: string;
    finished: string;
    tally: string;
    progress: string;
    progressSkipped: string;
    progressSkippedOne: string;
    back: string;
    skip: string;
    peek: string;
    open: string;
    undoSkip: string;
    wasSkipped: string;
  };
  plan: {
    empty: string;
    unplaced: string;
    allPlaced: string;
    dragHint: string;
    zoomIn: string;
    zoomOut: string;
    place: string;
    peek: string;
    open: string;
    route: string;
  };
  queue: {
    nowServing: string;
    idle: string;
    waiting: string;
    recent: string;
    callNext: string;
    empty: string;
    all: string;
    count: string;
    onPage: string;
  };
  map: {
    label: string;
    empty: string;
    unplaced: string;
    allPlaced: string;
    dragHint: string;
    cluster: string;
    unavailable: string;
    nonePlaced: string;
    place: string;
    peek: string;
    open: string;
    route: string;
  };
};

export const ENGLISH_COPY: UiCopy = {
  locale: "en-US",
  present: {
    rows: "Rows",
    table: "Table",
    board: "Board",
    tiles: "Tiles",
    sheet: "Sheet",
    report: "Report",
    pivot: "Pivot",
    calendar: "Calendar",
    gantt: "Gantt",
    timeline: "Planning",
    compare: "Compare",
    review: "Review",
    map: "Map",
    plan: "Floor plan",
    queue: "Queue",
    chart: "Chart",
    group: "How to view",
  },
  frame: {
    columns: "Columns",
    show: "Show",
    series: "series",
    column: "column",
    empty: "No cells to show.",
    noSeries: "This column has no values to chart.",
    required: "always shown",
    optional: "optional",
    showColumn: "Show {column}",
    moveColumn: "Move {column}",
    moveColumnHint: "Drag to move it. Alt + ↑ / ↓ moves it, Alt + ← / → changes its width.",
    pinColumn: "Keep {column} in sight at the left",
    columnWidth: "{column}: {width} pixels",
    resetColumns: "Back to the original columns",
  },
  shortcuts: {
    title: "Keyboard shortcuts",
    here: "On this screen",
    none: "This screen has no shortcuts",
    or: "or",
    show: "Show the shortcuts",
    editing: "In a table you write in",
    edit: "Write in the row",
    nextCell: "Go to the next cell",
    finish: "Finish the row",
    undo: "Leave the row as it was",
    fill: "Fill with the value above",
    move: "Move the row",
    photo: "On a photo",
    number: "In a number",
    sum: "Work out a sum: 1250 * 1.13",
    chosen: "In a record already chosen",
    openChosen: "Open it",
    date: "In a date",
    nextDay: "The next day",
    previousDay: "The day before",
    monthStart: "The first of the month",
    monthEnd: "The last of the month",
  },
  selection: {
    chosen: "chosen",
    chosenOne: "chosen",
    clear: "Clear selection",
    all: "Select all",
    row: "Select row",
    named: "Select {name}",
    more: "More actions",
    moreOf: "More actions for {name}",
    allMatching: "Select all {count} that match",
    pile: "Choose the group «{name}»",
  },
  pager: {
    size: "Rows per page",
    sizeHint: "{size} per page — click to change",
    prev: "Previous page",
    next: "Next page",
  },
  dock: {
    label: "Actions",
    more: "More actions",
  },
  record: {
    prev: "Previous record",
    next: "Next record",
    location: "Location",
    status: "Status",
    faces: "Record faces",
    unsaved: "unsaved",
    unsavedOne: "1 change unsaved",
    unsavedMany: "{count} changes unsaved",
    unsavedAny: "Unsaved changes",
    save: "Save",
    saving: "Saving…",
    saved: "Saved",
    saveAndNew: "Save and new",
    discard: "Discard",
    failed: "failed",
    notices: "Notices about this record",
    noticeOne: "{count} notice",
    noticeMany: "{count} notices",
    blocking: "What is wrong with this record",
    created: "Created",
    updated: "Last changed",
  },
  shell: {
    modules: "All modules",
    menus: "Module menus",
    close: "Close",
    notices: "Notices",
    closeNotice: "Dismiss notice",
    preview: "Preview",
    previewTag: "preview",
    closePreview: "Close preview",
    account: "My account",
    openAsPanel: "Open as panel",
    openNavigation: "Open the navigation",
    navigation: "Navigation",
    search: "Search…",
  },
  guide: {
    label: "Guided tour",
    progress: "{current} of {total}",
    step: "{progress}: {title}",
    next: "Next",
    back: "Back",
    skip: "Skip the tour",
    finish: "Done",
  },
  field: {
    drop: "Drop a file here, or choose one.",
    dropMany: "Drop files here, or choose them.",
    chooseFile: "Choose file",
    chooseFiles: "Choose files",
    changeFile: "Change",
    removeFile: "Remove",
    tooManyFiles: "Only the first {max} of {count} were taken: up to {max} at a time.",
    cancel: "Cancel",
    uploadProgress: "upload progress",
    fileUnreadable: "We could not read the file",
    tryAnother: "Try another one",
    fileNotSent: "The file was not sent",
    sendAgain: "Send again",
    required: "required",
    optional: "optional",
    sections: "Sections of the form",
    help: "Help",
    unset: "not set",
    none: "None",
    changed: "changed",
    showSecret: "Show password",
    hideSecret: "Hide password",
    capsLock: "Caps Lock is on",
    secretSet: "password set",
    newTab: "opens in a new tab",
    hours: "h",
    unit: "Unit",
    palette: "Palette",
  },
  choice: {
    noResults: "No results",
    search: "Search",
  },
  search: {
    tools: "Filter, group and favorites",
    toolsShort: "Filter",
    quickFilters: "Quick filters",
    placeholderFields: "Search by {fields}…",
    suggestions: "Suggestions",
    toolsSetOne: "{label}, {count} applied",
    toolsSetMany: "{label}, {count} applied",
    editChip: "Click to edit",
    editNamed: "Edit {label}",
    removeChip: "Remove {label}: {value}",
    removeFilter: "Remove filter {label}",
    removeGroup: "Stop grouping by {label}",
    and: "and",
    or: "or",
    groupedBy: "grouped by",
    narrowedBy: "showing",
    moreFacets: "+{count}",
    fewerFacets: "show less",
    removeGrouping: "Stop grouping",
    clearAll: "Clear every filter and grouping",
    switchJoin: "All of them, or any of them",
    joins: { all: "all", any: "any", none: "none" },
    notWord: "not",
    landsHere: "the next one lands here",
    closeGroup: "Close this group",
    typeValue: "value…",
    dropField: "Ask about another field",
    dropOp: "Compare another way",
    openBuilder: "Open all of this in the builder",
    openBuilderHere: "Open this condition in the builder",
    askField: "ask about",
    askAttribute: "pick an attribute",
    literal: "Search",
    literalChip: "Search “{text}”",
    askOp: "compared how",
    askJoin: "these rules match",
    unreadable:
      "We cannot read this filter as a tree — here it is as it stands. It can still be edited as JSON below.",
    askValue: "to what",
    condition: "{field} {op} {value}",
    within: "is in",
    fromSession: "the session's {name}",
    parameter: "the parameter {name}",
    andMore: "and {count} more",
    valuesChip: "{field}: {values}",
    unfoldHint: "matching “{text}”",
    unfold: "show the ones that match",
    fold: "hide them",
    searchingRecords: "Searching…",
    noRecords: "Nothing matches",
    recordsFailed: "The search could not be done",
    moreRecords: "Search more…",
    advanced: "Advanced search…",
    keys: {
      move: "move",
      put: "set",
      open: "open",
      complete: "complete",
      undo: "undo",
      panel: "filters",
      advanced: "advanced",
    },
    recent: "Recent",
    searchBy: "Search by",
    removed: "Removed: {label}",
    undo: "Undo",
    chipMarked: "{label} marked. Delete removes it, Enter edits it, arrows move.",
    editValue: "Change the value of {label}",
    changeOp: "Compare {field} another way",
    findIn: "Search in {column}",
    placeholder: "Search…",
    filters: "Filters",
    groupBy: "Group by",
    favorites: "Favorites",
  },
  failed: {
    operation: "We could not complete the operation",
    list: "We could not read the list",
    loading: "Loading…",
    retry: "Try again",
  },
  table: {
    add: "Add",
    row: "row",
    rows: "rows",
    yes: "yes",
    no: "no",
    mean: "mean {value}",
    min: "min {value}",
    max: "max {value}",
    distinct: "{value} distinct",
    detail: "Row detail",
    pileMore: "Show {count} more",
    pileMoreOf: "Show {count} more of {left}",
    pileShown: "Showing {shown} of {count}",
    pilesMoreOne: "Show one more group",
    pilesMore: "Show {count} more groups",
    pilesMoreOf: "Show {count} more groups of {left}",
    pilesShown: "Showing {shown} of {count} groups",
    widen: "Drag to change the width of {column}; double click fits it to its content",
    branch: "What it holds",
    level: "Level {level}: ",
  },
  menu: {
    empty: "Nothing matches.",
  },
  list: {
    empty: "There is nothing here yet.",
    emptyFiltered: "Nothing matches what is on.",
    countOne: "1 record",
    count: "{count} records",
    peek: "Quick look",
    open: "Open",
    refreshing: "Updating the list…",
  },
  activity: {
    bySystem: "the system",
    more: "show the whole error",
    less: "show less",
    internal: "internal",
    internalNote: "Internal note: it stays in here",
    writeNote: "Log a note",
    notePlaceholder: "A note that stays in here…",
    recipients: "Who receives it",
    noRecipients: "nobody to send it to yet",
    messagePlaceholder: "Write a message…",
    emptyMessages: "Nobody has written here yet.",
    emptyEvents: "Nothing has been logged yet.",
    title: "Activity",
    open: "Open the {label}",
    fold: "Fold the {label}",
    alerts: "Notices",
    conversation: "Conversation",
    history: "History",
    viewTimeline: "Timeline",
    moreAlerts: "Show {count} more",
    fewerAlerts: "Show fewer",
    filters: "Show",
    filterAll: "All",
    filterConversation: "Messages",
    filterNotes: "Notes",
    filterEvents: "Events",
    today: "Today",
    yesterday: "Yesterday",
    emptyFilter: "Nothing of this kind yet.",
    empty: "empty",
    before: "before:",
    after: "now:",
    allChanges: "See the {count} changes",
    goTo: "Go to {owner}",
    send: "Send",
    sending: "Sending…",
    cancel: "Cancel",
    channel: "How this is sent",
    discard: "Discard",
    logNote: "Log the note",
    planned: "Next up",
    overdue: "Overdue",
    dueToday: "Today",
    markDone: "Mark as done",
    pinned: "Pinned",
    foldedEvents: "{count} changes by {who}",
    foldedEventsSystem: "{count} changes by the system",
    showChanges: "Show the changes",
    hideChanges: "Hide the changes",
  },
  copyable: {
    label: "Copy",
    done: "Copied",
    failed: "Could not copy",
    field: "Copy «{label}»",
    empty: "Nothing to copy",
    uncover: "Show",
    cover: "Hide",
    covered: "covered",
    report: "Copy the error",
  },
  richText: {
    toolbar: "Text formatting",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    strike: "Strikethrough",
    heading: "Heading",
    subheading: "Subheading",
    bulletList: "Bulleted list",
    orderedList: "Numbered list",
    quote: "Quote",
    link: "Link",
    linkUrl: "Link address",
    applyLink: "Apply",
    removeLink: "Remove link",
    badLink: "Write a website (example.com), an email or a phone number.",
    table: "Insert table",
    undo: "Undo",
    redo: "Redo",
    clear: "Clear formatting",
    mentions: "People",
    noMatches: "Nobody matches",
    image: "Insert image",
    imageUploading: "Uploading the image…",
    imageFailed: "The image could not be uploaded.",
    video: "Insert video",
    videoUrl: "Video address",
    insertVideo: "Insert",
    badVideo: "Paste the link of a video from {providers}.",
    videoTitle: "{provider} video",
  },
  sorting: {
    label: "Sort",
    by: "sort by",
    asc: "ascending",
    desc: "descending",
    clear: "no order",
    addHint: "Shift+click to add as a tie-breaker",
    place: "sort {place}, {direction}",
    add: "Add a criterion",
    none: "No order: the rows go as they came.",
    flip: "Flip the order by {field}",
    remove: "Remove the order by {field}",
    move: "Move the order by {field}",
    more: "{label} +{count}",
    then: "then by",
  },
  dates: {
    lastUnits: {
      day: "the last {count} days",
      week: "the last {count} weeks",
      month: "the last {count} months",
      quarter: "the last {count} quarters",
      year: "the last {count} years",
    },
    nextUnits: {
      day: "the next {count} days",
      week: "the next {count} weeks",
      month: "the next {count} months",
      quarter: "the next {count} quarters",
      year: "the next {count} years",
    },
    withCurrent: "{window} and {current}",
    startOf: {
      day: "the start of the day",
      week: "the start of the week",
      month: "the start of the month",
      quarter: "the start of the quarter",
      year: "the start of the year",
    },
    last: "last {count} {unit}",
    prior: "previous {unit}",
    day: "day",
    days: "days",
    week: "week",
    weeks: "weeks",
    month: "month",
    months: "months",
    quarter: "quarter",
    quarters: "quarters",
    year: "year",
    years: "years",
  },
  ops: {
    "=": "is",
    "!=": "is not",
    like: "contains",
    "starts with": "starts with",
    in: "is one of",
    "not in": "is none of",
    ">": "greater than",
    ">=": "at least",
    "<": "less than",
    "<=": "at most",
    "is null": "is empty",
    "is not null": "is not empty",
    contains: "includes",
    "not contains": "does not include",
    between: "is between",
  },
  calendar: {
    week: "Week {n}",
    weekShort: "W{n}",
    weekOfYear: "Week {n}, {year}",
    quarter: "Q{n}",
    quarterOfYear: "Q{n} {year}",
    today: "Today",
    chooseMonth: "Choose a month",
    thisMonth: "the current month",
    previousYear: "Previous year",
    nextYear: "Next year",
    wholeYear: "All of {year}",
    keys: { today: "t", monthStart: "m", monthEnd: "h" },
  },
  grouping: {
    label: "Group by",
    none: "Not grouped.",
    add: "add a level",
    remove: "remove this level",
    up: "one level out",
    down: "one level in",
    clear: "stop grouping",
    grain: "how finely",
  },
  editable: {
    add: "Add a line",
    addRow: "Add a row",
    empty: "No lines yet.",
    remove: "Remove the line",
    reorder: "Move the row",
    reorderHint: "Drag it, or Alt + ↑ / ↓",
  },
  reload: {
    now: "Reload",
    menu: "Reload automatically",
    off: "Off",
    seconds: "{count} s",
    minutes: "{count} min",
    paused: "Paused: {reason}",
  },
  picker: {
    placeholder: "Pick one…",
    empty: "Nothing matches.",
    search: "Filter…",
    loading: "Loading…",
    more: "{count} more",
    refine: "— narrow the filter",
    open: "Open",
    browseAll: "Search more…",
    create: "Create «{name}»",
    createAndEdit: "Create and edit…",
    matched: "matches",
    loadingMore: "Loading more…",
    openIn: {
      modal: "Open in a modal",
      peek: "Quick look",
      page: "Open as the page",
      side: "Open beside",
      window: "Open in a window",
    },
    openMore: "Open in…",
    clear: "Clear",
  },
  cell: {
    missing: "missing",
    empty: "(empty)",
    emptyBin: "(empty)",
  },
  time: {
    justNow: "just now",
    invalid: "invalid date",
    noDate: "no date",
  },
  dialog: {
    expand: "Expand to a panel",
    cancel: "Cancel",
    back: "Back",
    next: "Next",
    finish: "Finish",
    busy: "Working…",
  },
  stepFlow: {
    steps: "Steps",
    position: "Step {index} of {total}",
    where: "Step {index} of {total} · {label}",
    announce: "{position}: {title}",
    done: "done",
    pending: "to do",
    cancel: "Cancel",
    back: "Back",
    next: "Next",
    finish: "Finish",
    working: "Working…",
  },
  report: {
    open: "Open {name}",
    close: "Close {name}",
    concept: "Item",
    actual: "Actual",
    projected: "Projected",
    total: "Total",
  },
  builder: {
    filter: "Filter",
    order: "Order",
    groupBy: "Group by",
    totals: "Totals per pile",
    filterPiles: "Filter the piles",
    pileOrder: "Pile order",
    pilePage: "Pile page",
    fields: "Fields",
    noOrder: "No order of its own: the model's.",
    noGrouping: "Not grouped: the whole list.",
    noTotals: "No totals: just how many rows there are.",
    noPileOrder: "No order of its own: by each level's field, ascending.",
    allFields: "All of the model's.",
    someFields: "{shown} of {total} — the identity always travels.",
    addOrder: "order by…",
    addGroup: "group by…",
    addPileOrder: "Order the piles by another field",
    ascending: "ascending",
    descending: "descending",
    flip: "tap to flip",
    changeGrain: "tap to change the cut",
    dropOrder: "remove this sort",
    dropTotal: "remove this total",
    totalFunction: "how «{name}» is computed",
    totalField: "field of «{name}»",
    pileOrderField: "order the piles by",
    pileOrderDirection: "order direction",
    dropRule: "remove this rule",
    dropGroup: "remove this group",
    addRule: "add a rule after this one",
    addNested: "add a nested group after this one",
    pilesNote:
      "Over what they folded — the totals above, and «count» — not over the rows: that is the filter above.",
    pilePageNote:
      "Only the first level: once a page is asked for, the deeper levels answer only for the piles that survived.",
    limitPiles: "Limit how many piles come back",
    ruleField: "Field",
    ruleOperator: "Comparison",
    noValue: "no value",
    ruleValue: "Value",
    replaceValue: "Write a value instead of",
    chooseValue: "Choose…",
    from: "from…",
    to: "to…",
    value: "value…",
    json: "The criteria, as JSON",
    jsonFilter: "The filter, as JSON",
    invalidJson: "this is not valid JSON",
    editor: "Code editor",
    format: "Format",
    notCriteria: "a criteria is an object with selection, order, grouping or specification",
    notFilter: "this is not a filter: it needs a condition or an all/any/negate",
    apply: "Apply",
    add: "Add",
    cancel: "Cancel",
    totalAs: "as «{name}»",
    addTotal: "Add a total",
    dropOrderBy: "remove the order by {field}",
    dropLevel: "remove the level {field}",
  },
  pivot: {
    total: "Total",
    rows: "rows",
    open: "Open {row} × {column}",
    measures: "Measures",
    rowsAxis: "Rows",
    columnsAxis: "Columns",
    addLevel: "Add to {axis}",
    removeLevel: "Remove {level}",
    swap: "Swap rows and columns",
    download: "Download",
    fromSearch: "from the search's grouping",
  },
  chart: {
    count: "count",
    rest: "others ({count})",
    empty: "Nothing to chart.",
    pieNegative: "A pie cannot show negative values — try bars.",
    hidden:
      "{count} more not drawn: this measure does not add up, so they cannot be gathered into «others». The pivot shows them all.",
    kind: "Chart type",
    bar: "Bars",
    line: "Lines",
    area: "Area",
    pie: "Pie",
    measure: "Measure",
    categoriesAxis: "Axis",
    seriesAxis: "Series",
    stacked: "Stack",
    cumulative: "Cumulative",
    ascending: "Smallest first",
    descending: "Largest first",
    hideSeries: "Hide {name}",
    showSeries: "Show {name}",
    open: "Open {name}",
    sumOf: "sum of {name}",
    averageOf: "average of {name}",
    change: "change",
    compareWith: "Compare with {name}",
    moreMeasures: "{name} +{count}",
    against: "vs {name}",
  },
  person: {
    unassigned: "unassigned",
    email: "Write an email",
    call: "Call",
    whatsapp: "WhatsApp",
  },
  formList: {
    add: "Add",
    empty: "None yet.",
    untitled: "Number {number}",
    up: "Move {name} up",
    down: "Move {name} down",
    remove: "Remove {name}",
  },
  formProblems: { one: "One thing to correct", many: "{count} things to correct" },
  settlement: {
    here: "You are here",
    total: "Total",
    left: "Left to apply",
    due: "Still to pay",
    more: "And {count} more",
  },
  allocation: {
    label: "Spread {amount}",
    amount: "To spread",
    left: "Left",
    over: "Over by",
    inOrder: "Fill in order",
    byWeight: "Share by weight",
    clear: "Clear",
    item: "Item",
    limit: "Pending",
    given: "Amount",
    after: "Left",
    overLimit: "More than {limit}",
    closed: "Closed",
    whole: "All",
    wholeOf: "All to {name}",
  },
  lines: {
    add: "Add a line",
    search: "Search the lines…",
    edit: "Edit line",
    remove: "Remove line",
    empty: "No lines yet.",
    done: "Done",
    addSection: "Add a section",
    addNote: "Add a note",
    section: "Section",
    note: "Note",
  },
  lineItems: {
    one: "{count} line",
    many: "{count} lines",
    shown: "{shown} of {count} lines",
    newLine: "New line",
    noMatch: "No line matches «{query}».",
    removed: "Removed «{name}».",
    undo: "Undo",
    table: "Lines",
  },
  priority: {
    label: "Priority",
    level: "{value} of {max}",
    none: "no priority",
  },
  board: {
    tileFailed: "«{title}» could not be read",
    failed: "The board's numbers could not be read",
    noData: "No data",
    emptyLane: "Nothing in this stage.",
    moveHint: "Drag it, or Alt + ← / → to move it to another stage",
    moved: "{name} moved to {column}",
    quickCreate: "Quick create in {column}",
    quickPlaceholder: "Name… (Enter creates)",
    fold: "Fold {column}",
    unfold: "Unfold {column}",
    addColumn: "Add a stage",
    addColumnPlaceholder: "Stage name… (Enter adds)",
  },
  elapsed: {
    label: "Waiting",
    waiting: "Waiting for {time}",
  },
  stepper: {
    label: "Quantity",
    decrease: "One less",
    increase: "One more",
    remove: "Remove",
  },
  plans: {
    current: "Your plan",
    included: "Included",
    excluded: "Not included",
    onRequest: "On request",
  },
  range: {
    min: "Minimum",
    max: "Maximum",
  },
  price: {
    now: "Now",
    before: "Before",
    free: "Free",
    per: "per",
    off: "{percent}% off",
  },
  rating: {
    label: "Rating",
    average: "{value} out of {max}",
    count: "{count} reviews",
    countOne: "{count} review",
    none: "not rated yet",
    stars: "{value} of {max} stars",
  },
  gallery: {
    label: "Images",
    roledescription: "gallery",
    previous: "Previous image",
    next: "Next image",
    position: "Image {index} of {total}",
    play: "Play the video",
    open: "Open full size",
    close: "Close",
    empty: "No images yet",
  },
  carousel: {
    roledescription: "carousel",
    slide: "slide",
    position: "{index} of {total}",
    previous: "Previous slide",
    next: "Next slide",
    goTo: "Go to slide {index}",
    pause: "Pause",
    play: "Play",
  },
  ribbon: {
    pause: "Pause the ribbon",
    play: "Play the ribbon",
  },
  stories: {
    label: "Stories",
    open: "Stories of {name}",
    seen: "seen",
    unseen: "new",
    viewer: "Stories of {name}",
    position: "{index} of {total}",
    previous: "Previous",
    next: "Next",
    pause: "Pause",
    play: "Play",
    close: "Close",
  },
  notifications: { today: "Today", before: "Earlier", more: "See more" },
  portalNav: { label: "My portal" },
  navigation: { back: "Back", menu: "Menu" },
  inbox: {
    label: "Notifications",
    unread: "Unread",
    unreadCount: "{count} unread",
    markAllRead: "Mark all as read",
    seeAll: "See all",
    empty: "Nothing new",
  },
  outcome: {
    figure: "Number",
  },
  kiosk: {
    reach: "Bring it down within reach",
    reachOff: "Back to full height",
    start: "Touch to start",
  },
  keypad: {
    label: "Number pad",
    backspace: "Delete the last digit",
    clear: "Clear",
    decimal: "Decimal point",
    sign: "Change the sign",
  },
  timeline: {
    prev: "Previous",
    next: "Next",
    today: "Today",
    goTo: "Go to a date",
    zoom: "Zoom",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fullscreen: "Full screen",
    exitFullscreen: "Exit full screen",
    scale: "Scale",
    scales: { day: "Day", week: "Week", month: "Month", year: "Year" },
    clash: "overlaps another",
    moveHint:
      "Drag it to move it, its right edge to stretch it; Alt + arrows from the keyboard",
    moved: "{name}: {range}",
    create: "Create in {row} · {at}",
  },
  kanbanState: {
    label: "State",
    normal: "In progress",
    done: "Ready for the next stage",
    blocked: "Blocked",
  },
  activityState: {
    none: "No activities",
    overdue: "Overdue",
    today: "Due today",
    planned: "Planned",
  },
  relation: {
    open: "Open",
    none: "Not set",
  },
  relationCard: {
    summary: "Summary of {name}",
  },
  totals: {
    less: "less",
    details: "Details: {label}",
    open: "Open",
    unlink: "Unlink",
    credits: "Outstanding credits",
    apply: "Apply",
    applyCredit: "Apply {label}",
  },
  inlineEdit: {
    addTag: "Add…",
    createTag: "Create «{name}»",
    editCell: "Edit {column}",
  },
  attachments: {
    label: "Attachments",
    empty: "No files attached yet.",
    emptyAdd: "No files attached yet. Drop them here, or choose them.",
    add: "Drop more files here, or choose them.",
    download: "Download",
    remove: "Remove the file",
    removed: "Removed «{name}».",
    undo: "Undo",
    uploading: "Uploading {name}",
    cancelUpload: "Cancel the upload",
    failed: "The file could not be uploaded.",
    retry: "Try again",
    files: "Files",
    downloadAll: "Download all",
    downloadFailed: "«{name}» could not be downloaded.",
  },
  fieldPath: {
    kind: {
      number: "Number",
      text: "Text",
      choice: "One of a list",
      date: "Date",
      datetime: "Date and time",
      boolean: "Yes or no",
      record: "A record",
      records: "Several records",
      object: "Object",
    },
    choose: "Choose a field",
    search: "Search a field",
    back: "Back",
    loading: "Loading the fields…",
    failed: "The fields could not be loaded.",
    failedHint: "Try again in a moment, or copy the error for whoever maintains the model.",
    empty: "No field matches.",
    self: "«{label}» itself",
    opens: "shows its fields",
    addColumn: "Add a column",
    addLevel: "Group by another field",
    match: { label: "How many of «{relation}»", any: "some", none: "none", all: "all" },
    say: {
      any: "some of {relation} with {inner}",
      none: "none of {relation} with {inner}",
      all: "all of {relation} with {inner}",
      one: "{relation} > {inner}",
    },
  },
  preview: {
    label: "Preview",
    download: "Download",
    unsupported: "There is no preview for this kind of file. You can still download it.",
    loading: "Loading the preview…",
    failed: "The file could not be shown.",
    page: "Page {page} of {total}",
    previousPage: "Previous page",
    nextPage: "Next page",
    previousFile: "Previous file",
    nextFile: "Next file",
    imageTools: "Image tools",
    tools: "PDF tools",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    zoom: "{percent}%",
    fitWidth: "Fit width",
    fitPage: "Fit page",
    rotate: "Rotate",
    fit: "Fit",
    actualSize: "Actual size",
    kind: {
      image: "Image",
      pdf: "PDF",
      text: "Text",
      markdown: "Document",
      video: "Video",
      audio: "Audio",
      office: "Office document",
      other: "File",
    },
    office: { doc: "Word document", sheet: "Spreadsheet", slides: "Presentation" },
    officeSentence: "Its program draws it best. Open it or download it.",
    open: "Open",
  },
  player: {
    back: "Back {seconds} seconds",
    forward: "Forward {seconds} seconds",
    speed: "Speed",
    moments: "Moments",
    transcript: "Transcript",
    goTo: "Go to {time}",
    noteAt: "Note at {time}",
    notePlaceholder: "What happens here",
    saveNote: "Save",
    cancelNote: "Cancel",
    noteFailed: "The note was not saved. What you wrote is still here.",
    removeMoment: "Remove «{name}»",
    removeFailed: "«{name}» could not be removed. Try again.",
    follow: "Back to what is playing",
  },
  camera: {
    open: "Take a photo",
    openVideo: "Record a video",
    label: "Camera",
    live: "What the camera sees",
    review: "What was taken",
    starting: "Opening the camera… The browser may ask for permission.",
    mode: "What to take",
    photo: "Photo",
    video: "Video",
    take: "Take photo",
    record: "Record",
    stop: "Stop",
    recording: "{time} of {limit}",
    usePhoto: "Use photo",
    useVideo: "Use video",
    retake: "Take again",
    switch: "Switch camera",
    close: "Close the camera",
    unavailable: "The camera could not be opened",
    denied:
      "The browser did not give permission. Allow the camera for this site and try again.",
    missing: "No camera was found on this device.",
    busy: "Another program is using it. Close it and try again.",
    insecure: "The browser only gives the camera to a secure page (https).",
    silent: "Without a microphone: the video will have no sound.",
    again: "Try again",
  },
  microphone: {
    open: "Record a voice note",
    label: "Voice note",
    starting: "Opening the microphone… The browser may ask for permission.",
    recording: "{time} of {limit}",
    quiet: "Nothing is being heard. Check that the microphone is not muted.",
    stop: "Stop",
    review: "What was recorded",
    use: "Use the recording",
    retake: "Record again",
    close: "Close the microphone",
    voice: "Voice note",
    unavailable: "The microphone could not be opened",
    denied:
      "The browser did not give permission. Allow the microphone for this site and try again.",
    missing: "No microphone was found on this device.",
    busy: "Another program is using it. Close it and try again.",
    insecure: "The browser only gives the microphone to a secure page (https).",
    again: "Try again",
  },
  scan: {
    label: "Read codes",
    aim: "Hold the code inside the frame.",
    type: "Type the code or use the scanner.",
    unsupported: "This browser does not read codes with the camera. Type it below.",
    typed: "Code",
    add: "Add",
    failed: "This code could not be looked up. Try again.",
    looking: "Looking up {code}…",
  },
  chat: {
    thread: "Conversation",
    empty: "No messages yet. Write the first one.",
    loadOlder: "Load earlier messages",
    loadingOlder: "Loading earlier messages…",
    jumpLatest: "Jump to the latest",
    today: "Today",
    yesterday: "Yesterday",
    composer: "Message",
    placeholder: "Write a message… Enter sends, Shift+Enter starts a new line",
    send: "Send",
    unread: "{count} unread",
    conversations: "Conversations",
    newMessages: "New messages",
    sending: "Sending…",
    emoji: "Emoji",
    react: "Add a reaction",
    reaction: "{emoji}, {count}",
    replyTo: "In reply to {author}: {excerpt}",
    reply: "Reply",
    cancelReply: "Cancel the reply",
    edited: "edited",
    deleted: "This message was deleted",
    deletedNotice: "Message deleted",
    undo: "Undo",
    edit: "Edit",
    editLabel: "Edit the message",
    save: "Save",
    cancel: "Cancel",
    delete: "Delete",
    copyText: "Copy the text",
    pin: "Pin",
    unpin: "Unpin",
    pinned: "Pinned",
    more: "More actions",
    actionsOf: "Actions on the message of {author}",
    failed: "Not sent",
    retry: "Retry",
    read: "Seen",
    replyInThread: "Reply in thread",
    threadOne: "1 reply",
    threadMany: "{count} replies",
    threadLast: "last {when}",
    threadTitle: "Thread",
    closeThread: "Close the thread",
    hideThread: "Hide the thread",
    resolved: "Resolved",
    resolve: "Resolve",
    reopen: "Reopen",
    alsoSend: "Also send to the conversation",
    unreadRule: "New",
    jumpLatestCount: "{count} new · Jump to the latest",
    typingOne: "{name} is typing…",
    typingTwo: "{first} and {second} are typing…",
    typingMany: "Several people are typing…",
    attach: "Attach",
    remove: "Remove {name}",
    dropFiles: "Drop the files to attach them",
    tooManyFiles: "Up to {max} files per message.",
    record: "Record a voice note",
    recording: "Recording {time}",
    stopRecording: "Stop and keep",
    cancelRecording: "Discard the recording",
    micDenied: "The microphone could not be used. Check the browser's permission.",
    voiceNote: "Voice note",
    play: "Play",
    pause: "Pause",
    speed: "Speed {rate}",
    position: "{current} of {total}",
    transcript: "Transcript",
    showTranscript: "Show the transcript",
    hideTranscript: "Hide the transcript",
    transcriptAuto: "Automatic transcript",
    video: "Video",
    addToMessage: "Add to the message",
    commands: "Commands",
    approve: "Approve",
    reject: "Reject",
    approvalPending: "Waiting for approval",
    approvedBy: "Approved by {name}",
    rejectedBy: "Rejected by {name}",
    approved: "Approved",
    rejected: "Rejected",
    join: "Join",
    live: "Live",
    ended: "Ended",
    cancelled: "Cancelled",
    going: "Going",
    notGoing: "Not going",
    allDay: "All day",
    openRecord: "Open {title}",
    templateOptions: "See options",
    templateFields: "Fill in the template",
    templatePreview: "Preview",
    templateMissingOne: "1 field left",
    templateMissingMany: "{count} fields left",
    draft: "Draft",
  },
  canvas: {
    label: "Canvas",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fit: "Fit to screen",
    readOnly: "Read only",
  },
  theme: {
    label: "Theme",
    system: "System",
    light: "Light",
    dark: "Dark",
  },
  tree: {
    empty: "Nothing here yet.",
  },
  assist: {
    assistant: "Assistant",
    suggests: "suggests",
    suggestion: "Assistant's suggestion",
    source: "Source",
    accept: "Accept",
    dismiss: "Dismiss the suggestion",
    accepted: "Applied the assistant's suggestion.",
    acceptedIn: "Applied the assistant's suggestion to «{field}».",
    undo: "Undo",
    working: "The assistant is working…",
    cancel: "Cancel",
    madeBy: "Set by the assistant",
    acceptedBy: "Accepted by {name}",
    review: "Proposed changes",
    applyOne: "Apply 1 change",
    applyMany: "Apply {count} changes",
    discard: "Discard",
    all: "All the changes",
    chosen: "{count} of {total} chosen",
    noneChosen: "Choose at least one change.",
    savedOne: "Applied 1 change.",
    savedMany: "Applied {count} changes.",
    appliedOne: "Applied 1 change from the assistant.",
    appliedMany: "Applied {count} changes from the assistant.",
    added: "new",
    removed: "removed",
    changed: "changes",
    from: "from",
    to: "to",
    empty: "empty",
  },
  media: {
    dropImage: "Drop an image here, paste it, or choose one.",
    chooseImage: "Choose image",
    changeImage: "Change image",
    removeImage: "Remove image",
    notImage: "That file is not an image. Choose a PNG, JPG or WebP.",
    crop: "Image crop",
    cropHelp: "Drag the image, or move it with the arrow keys; + and − zoom in and out.",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    applyCrop: "Apply crop",
    cancel: "Cancel",
    signaturePad: "Signature pad",
    signatureHelp: "Sign with the mouse or a finger over the line.",
    clear: "Clear",
    typeName: "Type my name instead",
    drawInstead: "Draw the signature",
    typedName: "Name for the signature",
    signature: "Signature",
  },
  compare: {
    partial: "{count} records selected. Keep only records on this page to compare.",
    needSelection: "Choose records in the list to compare them.",
    needTwo: "Choose at least two records to compare.",
    tooMany: "{count} records are chosen. Compare at most {max}.",
    onlyDiff: "Only differences",
    pin: "Pin",
    pinned: "Reference",
    unpin: "Unpin reference",
    peek: "Look",
    open: "Open",
    field: "Field",
    differs: "Differs",
    best: "Best",
    noDiff: "These records show the same values.",
    matrix: "Lines",
    line: "Line",
    cell: "Value",
    count: "{count} records",
  },
  review: {
    empty: "There are no records to review.",
    finished: "Nothing left to review",
    tally: "{done} done, {skipped} skipped, {remaining} remaining.",
    progress: "{at} of {total} · {remaining} remaining",
    progressSkipped: "{at} of {total} · {remaining} remaining · {skipped} skipped",
    progressSkippedOne: "{at} of {total} · {remaining} remaining · 1 skipped",
    back: "Back",
    skip: "Skip",
    peek: "Look",
    open: "Open",
    undoSkip: "Undo skip",
    wasSkipped: "This record was skipped.",
  },
  plan: {
    empty: "There are no records to place.",
    unplaced: "Not placed ({count})",
    allPlaced: "Every record has a place.",
    dragHint: "Drag a record onto the drawing. Arrow keys nudge the chosen one.",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    place: "Place on the drawing",
    peek: "Look",
    open: "Open",
    route: "Route",
  },
  queue: {
    nowServing: "Now serving",
    idle: "No ticket is being served.",
    waiting: "{count} waiting",
    recent: "Just called",
    callNext: "Call next",
    empty: "There are no records in the queue.",
    all: "Waiting",
    count: "{count}",
    onPage: "{count} on this page",
  },
  map: {
    label: "Map",
    empty: "There are no records to place.",
    unplaced: "Not placed ({count})",
    allPlaced: "Every record has a place.",
    dragHint:
      "Drag a pin, or a record from the list, to report a new coordinate. The pin stays until the list saves it.",
    cluster: "{count} records here",
    unavailable: "The map background could not load.",
    nonePlaced: "No record has coordinates yet.",
    place: "Place on the map",
    peek: "Look",
    open: "Open",
    route: "Route",
  },
};

/* The store is `copyStore`, the same one an application's catalog is built on. Not public:
   `copy.tsx` builds the `Provider` over it, so a branch and a function read the same words. */
export const uiCopyStore = copyStore(ENGLISH_COPY);

/** What changes of web-ui's words, at any depth: `{ search: { joins: { any: "o" } } }`. */
export type UiCopyOverride = CopyOverride<UiCopy>;

/** The installed words: for formatters and sentences that are not a component. */
export const currentCopy: () => UiCopy = uiCopyStore.current;

/** BCP-47 the formatters read when they are not a component. */
export function currentCopyLocale(): string {
  return uiCopyStore.current().locale;
}

/** English with `over` on top, without installing it. */
export const mergeCopy: (over?: UiCopyOverride) => UiCopy = uiCopyStore.merge;

/** Sets the session's words: once, before the first draw — and the one global there is. */
export const installCopy: (over?: UiCopyOverride) => UiCopy = uiCopyStore.install;
