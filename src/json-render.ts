/**
 * @module json-render
 * @description json-render.dev integration for plugin-form
 *
 * This module enables plugin-form to export form definitions as json-render specs,
 * allowing forms to be rendered as actual UI components using the json-render framework.
 *
 * ## What is json-render?
 *
 * json-render is a framework for User-Generated Interfaces (UGI). It allows AI to
 * generate JSON specs that describe UIs, which are then rendered natively using
 * predefined component catalogs.
 *
 * ## Integration Benefits
 *
 * 1. **Visual Forms**: Convert conversational forms into actual UI components
 * 2. **AI-Generated UIs**: Let AI customize form layouts based on context
 * 3. **Cross-Platform**: Render forms on web (React) or mobile (React Native)
 * 4. **Progressive Rendering**: Stream and render specs as they're generated
 * 5. **Validation**: json-render validates specs against component catalogs
 *
 * ## Usage
 *
 * ```typescript
 * // Export form to json-render spec
 * const spec = form.toJsonRenderSpec({
 *   catalog: '@json-render/react',
 *   schema: 'flat'
 * });
 *
 * // Render with json-render React
 * import { Renderer } from '@json-render/react';
 *
 * function MyForm({ spec, data }) {
 *   return (
 *     <Renderer
 *       spec={spec}
 *       data={data}
 *       registry={myComponentRegistry}
 *     />
 *   );
 * }
 * ```
 *
 * @see https://json-render.dev/docs
 */

import type {
  FormDefinition,
  FormControl,
  FormControlOption,
  FormSession,
  FieldState,
} from "./types.ts";

// ============================================================================
// JSON RENDER SPEC TYPES
// ============================================================================

/**
 * json-render element definition
 *
 * Each element in a spec has a type (from the catalog), props, and children.
 */
export interface JsonRenderElement {
  /** Component type from the catalog (e.g., 'Input', 'Button', 'Card') */
  type: string;
  /** Component properties */
  props: Record<string, unknown>;
  /** Array of child element IDs */
  children: string[];
  /** Optional visibility condition */
  visible?: JsonRenderVisibilityCondition;
}

/**
 * Visibility condition for conditional rendering
 */
export interface JsonRenderVisibilityCondition {
  /** Data path to check (e.g., '$data.form.isDirty') */
  path: string;
  /** Comparison operator */
  operator: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "exists" | "contains";
  /** Value to compare against */
  value?: unknown;
}

/**
 * json-render spec structure
 *
 * A spec describes a complete UI with a root element and element map.
 */
export interface JsonRenderSpec {
  /** ID of the root element */
  root: string;
  /** Map of element IDs to element definitions */
  elements: Record<string, JsonRenderElement>;
  /** Optional metadata */
  meta?: {
    /** Form definition ID this spec was generated from */
    formId?: string;
    /** Form name */
    formName?: string;
    /** Schema version */
    version?: number;
    /** Generation timestamp */
    generatedAt?: number;
  };
}

/**
 * Catalog configuration for spec generation
 */
export interface JsonRenderCatalogConfig {
  /** Catalog name (e.g., '@json-render/react', '@json-render/react-native') */
  catalog: string;
  /** Schema format to use */
  schema?: "flat" | "nested";
  /** Component mappings - map form control types to catalog component names */
  componentMap?: Record<string, string>;
}

/**
 * Options for generating json-render specs
 */
export interface ToJsonRenderSpecOptions {
  /** Catalog configuration */
  catalog: string | JsonRenderCatalogConfig;
  /** Current form session (for populating values) */
  session?: FormSession;
  /** Additional data to bind */
  data?: Record<string, unknown>;
  /** Layout style */
  layout?: "vertical" | "horizontal" | "card" | "wizard";
  /** Include submit button */
  includeSubmit?: boolean;
  /** Submit button label */
  submitLabel?: string;
  /** Custom element ID prefix */
  elementPrefix?: string;
}

// ============================================================================
// DEFAULT COMPONENT MAPPINGS
// ============================================================================

/**
 * =============================================================================
 * COMPREHENSIVE COMPONENT MAPPINGS FOR ALL JSON-RENDER SCHEMAS
 * =============================================================================
 *
 * These mappings support:
 * - @json-render/react (default flat schema)
 * - @json-render/react-native
 * - A2UI (Google's Agent-to-User Interaction)
 * - Adaptive Cards (Microsoft)
 * - AG-UI (CopilotKit)
 * - OpenAPI/Swagger schema types
 */

/**
 * Standard Form Input Components (@json-render/react & @json-render/react-native)
 * Basic form controls for data collection
 */
export const FORM_INPUT_COMPONENT_MAP: Record<string, string> = {
  // Text inputs
  text: "Input",
  email: "Input",
  password: "Input",
  number: "NumberInput",
  tel: "Input",
  url: "Input",
  search: "Input",
  color: "ColorPicker",

  // Boolean / Toggle
  boolean: "Checkbox",
  switch: "Switch",
  toggle: "Toggle",

  // Selection
  select: "Select",
  multiselect: "MultiSelect",
  combobox: "ComboBox",
  autocomplete: "Autocomplete",
  radio: "RadioGroup",
  radiocard: "RadioCardGroup",
  checkbox: "Checkbox",
  checkboxgroup: "CheckboxGroup",
  checklist: "CheckList",

  // Dates
  date: "DatePicker",
  datetime: "DateTimePicker",
  time: "TimePicker",
  daterange: "DateRangePicker",
  timerange: "TimeRangePicker",

  // Files
  file: "FileUpload",
  image: "ImageUpload",
  images: "ImageGallery",
  avatar: "AvatarUpload",
  document: "DocumentUpload",
  video: "VideoUpload",
  audio: "AudioUpload",

  // Long text
  textarea: "TextArea",
  richtext: "RichTextEditor",
  markdown: "MarkdownEditor",
  code: "CodeEditor",
  json: "JsonEditor",

  // Range
  range: "Slider",
  slider: "Slider",
  rating: "Rating",
  star: "StarRating",

  // Specialized
  signature: "SignaturePad",
  otp: "OTPInput",
  pin: "PinInput",
  captcha: "Captcha",
  hidden: "HiddenInput",
};

/**
 * A2UI Components (Google's Agent-to-User Interaction Protocol)
 * Reference: https://a2ui.org
 */
export const A2UI_COMPONENT_MAP: Record<string, string> = {
  // Layout
  column: "Column",
  row: "Row",
  stack: "Stack",
  spacer: "Spacer",
  divider: "Divider",
  scroll: "ScrollView",

  // Display
  text: "Text",
  heading: "Heading",
  subheading: "Subheading",
  caption: "Caption",
  code: "CodeBlock",
  quote: "Blockquote",

  // Media
  image: "Image",
  icon: "Icon",
  avatar: "Avatar",
  badge: "Badge",

  // Input (A2UI specific)
  textinput: "TextInput",
  numberinput: "NumberInput",
  datetimeinput: "DateTimeInput",
  switchinput: "SwitchInput",
  selectioninput: "SelectionInput",

  // Actions
  button: "Button",
  link: "Link",
  chip: "Chip",

  // Feedback
  progress: "ProgressIndicator",
  loading: "LoadingIndicator",
  skeleton: "Skeleton",
};

/**
 * Adaptive Cards Components (Microsoft)
 * Reference: https://adaptivecards.io
 */
export const ADAPTIVE_CARDS_COMPONENT_MAP: Record<string, string> = {
  // Containers
  adaptivecard: "AdaptiveCard",
  container: "Container",
  columnset: "ColumnSet",
  column: "Column",
  factset: "FactSet",
  table: "Table",

  // Elements
  textblock: "TextBlock",
  image: "Image",
  media: "Media",
  richTextBlock: "RichTextBlock",

  // Input
  inputtext: "Input.Text",
  inputnumber: "Input.Number",
  inputdate: "Input.Date",
  inputtime: "Input.Time",
  inputtoggle: "Input.Toggle",
  inputchoiceset: "Input.ChoiceSet",

  // Actions
  actionsubmit: "Action.Submit",
  actionopenurl: "Action.OpenUrl",
  actionshowcard: "Action.ShowCard",
  actionexecute: "Action.Execute",
  actiontogglevisibility: "Action.ToggleVisibility",
};

/**
 * AG-UI Components (CopilotKit Agent User Interaction Protocol)
 * Reference: https://docs.copilotkit.ai/ag-ui
 */
export const AGUI_COMPONENT_MAP: Record<string, string> = {
  // Layout
  container: "Container",
  card: "Card",
  section: "Section",
  row: "Row",
  column: "Column",
  grid: "Grid",
  list: "List",
  table: "Table",

  // Typography
  text: "Text",
  heading: "Heading",
  subheading: "Subheading",
  code: "Code",

  // Data Display
  metric: "Metric",
  stat: "Stat",
  chart: "Chart",
  graph: "Graph",
  timeline: "Timeline",
  calendar: "Calendar",

  // Feedback
  alert: "Alert",
  toast: "Toast",
  notification: "Notification",
  badge: "Badge",
  tag: "Tag",
  pill: "Pill",
  progress: "Progress",
  spinner: "Spinner",
  skeleton: "Skeleton",

  // Interactive
  button: "Button",
  buttonGroup: "ButtonGroup",
  menu: "Menu",
  dropdown: "Dropdown",
  modal: "Modal",
  drawer: "Drawer",
  popover: "Popover",
  tooltip: "Tooltip",
  accordion: "Accordion",
  tabs: "Tabs",
  stepper: "Stepper",
  breadcrumb: "Breadcrumb",
  pagination: "Pagination",

  // Form (AG-UI specific)
  form: "Form",
  formfield: "FormField",
  input: "Input",
  textarea: "TextArea",
  select: "Select",
  multiselect: "MultiSelect",
  datepicker: "DatePicker",
  switch: "Switch",
  checkbox: "Checkbox",
  radiogroup: "RadioGroup",
  slider: "Slider",
  filedrop: "FileDrop",
};

/**
 * OpenAPI Schema Type Mappings
 * Maps OpenAPI data types to UI components
 */
export const OPENAPI_COMPONENT_MAP: Record<string, string> = {
  // Primitives
  string: "StringField",
  integer: "NumberField",
  number: "NumberField",
  boolean: "BooleanField",
  array: "ArrayField",
  object: "ObjectField",

  // String formats
  "string-email": "EmailField",
  "string-uri": "UrlField",
  "string-uuid": "UuidField",
  "string-date": "DateField",
  "string-datetime": "DateTimeField",
  "string-password": "PasswordField",
  "string-binary": "FileField",
  "string-byte": "Base64Field",

  // Number formats
  "number-float": "FloatField",
  "number-double": "DoubleField",
  "integer-int32": "Int32Field",
  "integer-int64": "Int64Field",
};

/**
 * Display Components (Non-input UI elements)
 */
export const DISPLAY_COMPONENT_MAP: Record<string, string> = {
  // Typography
  text: "Text",
  heading: "Heading",
  title: "Title",
  subtitle: "Subtitle",
  paragraph: "Paragraph",
  caption: "Caption",
  label: "Label",
  code: "Code",
  pre: "Preformatted",
  blockquote: "Blockquote",

  // Media
  image: "Image",
  icon: "Icon",
  avatar: "Avatar",
  video: "Video",
  audio: "Audio",
  carousel: "Carousel",
  gallery: "Gallery",

  // Data display
  metric: "Metric",
  stat: "Stat",
  kpi: "KPI",
  chart: "Chart",
  graph: "Graph",
  sparkline: "Sparkline",
  table: "Table",
  datagrid: "DataGrid",
  list: "List",
  timeline: "Timeline",
  calendar: "Calendar",
  map: "Map",
  tree: "Tree",

  // Status
  badge: "Badge",
  tag: "Tag",
  pill: "Pill",
  status: "StatusIndicator",
  dot: "StatusDot",
  trend: "TrendIndicator",

  // Feedback
  alert: "Alert",
  banner: "Banner",
  toast: "Toast",
  notification: "Notification",
  message: "Message",
  callout: "Callout",
  infobox: "InfoBox",
  tooltip: "Tooltip",
  popover: "Popover",

  // Loading
  spinner: "Spinner",
  loader: "Loader",
  skeleton: "Skeleton",
  shimmer: "Shimmer",
  progress: "ProgressBar",
  stepprogress: "StepProgress",
};

/**
 * Layout Container Components
 */
export const LAYOUT_COMPONENT_MAP: Record<string, string> = {
  // Basic layouts
  vertical: "Stack",
  horizontal: "Row",
  grid: "Grid",
  flex: "Flex",
  box: "Box",

  // Containers
  card: "Card",
  container: "Container",
  box: "Box",
  panel: "Panel",
  sheet: "Sheet",
  page: "Page",
  section: "Section",

  // Navigation layouts
  tabs: "Tabs",
  accordion: "Accordion",
  collapsible: "Collapsible",
  disclosure: "Disclosure",
  wizard: "Wizard",
  stepper: "Stepper",
  breadcrumbs: "Breadcrumbs",
  pagination: "Pagination",

  // Complex layouts
  sidebar: "SidebarLayout",
  splitpane: "SplitPane",
  resizable: "ResizablePanel",
  drawer: "Drawer",
  modal: "Modal",
  dialog: "Dialog",
  popover: "Popover",
  dropdown: "Dropdown",
  menu: "Menu",
  navbar: "Navbar",
  header: "Header",
  footer: "Footer",
  aside: "Aside",
  main: "Main",

  // Responsive
  responsive: "ResponsiveContainer",
  breakpoint: "Breakpoint",
  hidden: "Hidden",
  visible: "Visible",
};

/**
 * Action/Interactive Components
 */
export const ACTION_COMPONENT_MAP: Record<string, string> = {
  // Buttons
  button: "Button",
  iconbutton: "IconButton",
  buttongroup: "ButtonGroup",
  splitbutton: "SplitButton",
  menubutton: "MenuButton",
  actionbutton: "ActionButton",
  fab: "FloatingActionButton",

  // Links
  link: "Link",
  externallink: "ExternalLink",
  navigationlink: "NavigationLink",
  anchor: "Anchor",

  // Selection actions
  menu: "Menu",
  contextmenu: "ContextMenu",
  menubar: "MenuBar",
  toolbar: "Toolbar",
  commandbar: "CommandBar",

  // Toggle actions
  toggle: "Toggle",
  togglebutton: "ToggleButton",
  segmentedcontrol: "SegmentedControl",

  // Form actions
  submit: "SubmitButton",
  reset: "ResetButton",
  cancel: "CancelButton",
  save: "SaveButton",
  delete: "DeleteButton",
  edit: "EditButton",
  add: "AddButton",
  remove: "RemoveButton",

  // Upload/Download
  upload: "UploadButton",
  download: "DownloadButton",
  import: "ImportButton",
  export: "ExportButton",

  // Navigation
  back: "BackButton",
  next: "NextButton",
  previous: "PreviousButton",
  close: "CloseButton",
  expand: "ExpandButton",
  collapse: "CollapseButton",
};

/**
 * Navigation Components
 */
export const NAVIGATION_COMPONENT_MAP: Record<string, string> = {
  // Lists
  list: "List",
  listitem: "ListItem",
  navlist: "NavList",
  navitem: "NavItem",

  // Tree
  tree: "Tree",
  treeitem: "TreeItem",
  treenode: "TreeNode",

  // Menu
  menu: "Menu",
  menulist: "MenuList",
  menuitem: "MenuItem",
  submenu: "SubMenu",

  // Tabs
  tabs: "Tabs",
  tablist: "TabList",
  tab: "Tab",
  tabpanel: "TabPanel",

  // Breadcrumbs
  breadcrumbs: "Breadcrumbs",
  breadcrumbitem: "BreadcrumbItem",

  // Pagination
  pagination: "Pagination",
  pager: "Pager",
  pageitem: "PageItem",

  // Steps
  steps: "Steps",
  step: "Step",
  stepper: "Stepper",

  // Links
  link: "Link",
  navlink: "NavLink",
  routerlink: "RouterLink",
};

/**
 * Feedback/Status Components
 */
export const FEEDBACK_COMPONENT_MAP: Record<string, string> = {
  // Alerts
  alert: "Alert",
  banner: "Banner",
  callout: "Callout",
  message: "Message",
  notice: "Notice",
  warning: "Warning",
  error: "ErrorMessage",
  success: "SuccessMessage",
  info: "InfoMessage",

  // Notifications
  toast: "Toast",
  notification: "Notification",
  snackbar: "Snackbar",

  // Dialogs
  dialog: "Dialog",
  modal: "Modal",
  drawer: "Drawer",
  sheet: "Sheet",
  overlay: "Overlay",
  backdrop: "Backdrop",

  // Progress
  progress: "Progress",
  progressbar: "ProgressBar",
  circularprogress: "CircularProgress",
  linearprogress: "LinearProgress",
  stepprogress: "StepProgress",
  spinner: "Spinner",
  loader: "Loader",
  loading: "Loading",

  // Skeleton
  skeleton: "Skeleton",
  placeholder: "Placeholder",
  shimmer: "Shimmer",

  // Empty states
  empty: "EmptyState",
  nodata: "NoData",
  notfound: "NotFound",
  errorboundary: "ErrorBoundary",
};

/**
 * =============================================================================
 * COMBINED DEFAULT COMPONENT MAP
 * =============================================================================
 * This is the main export used by default - covers standard form inputs
 */
export const DEFAULT_COMPONENT_MAP: Record<string, string> = {
  ...FORM_INPUT_COMPONENT_MAP,
  ...A2UI_COMPONENT_MAP,
  ...ADAPTIVE_CARDS_COMPONENT_MAP,
  ...AGUI_COMPONENT_MAP,
  ...OPENAPI_COMPONENT_MAP,
  ...DISPLAY_COMPONENT_MAP,
  ...LAYOUT_COMPONENT_MAP,
  ...ACTION_COMPONENT_MAP,
  ...NAVIGATION_COMPONENT_MAP,
  ...FEEDBACK_COMPONENT_MAP,
};

/**
 * Input type mappings for HTML input[type] attribute
 * Maps form control types to HTML input types
 */
export const INPUT_TYPE_MAP: Record<string, string> = {
  text: "text",
  email: "email",
  password: "password",
  number: "number",
  tel: "tel",
  url: "url",
  search: "search",
  color: "color",
  date: "date",
  datetime: "datetime-local",
  time: "time",
  file: "file",
  range: "range",
  hidden: "hidden",
  month: "month",
  week: "week",
};

/**
 * Form-specific component mappings
 */
export const FORM_COMPONENT_MAP: Record<string, string> = {
  field: "FormField",
  fieldgroup: "FieldGroup",
  fieldset: "FieldSet",
  fieldarray: "FieldArray",
  label: "Label",
  helptext: "HelpText",
  hint: "Hint",
  error: "ErrorMessage",
  errortext: "ErrorText",
  section: "Section",
  divider: "Divider",
  separator: "Separator",
  spacer: "Spacer",
  submit: "SubmitButton",
  reset: "ResetButton",
};

// ============================================================================
// SPEC GENERATION
// ============================================================================

/**
 * Generate a unique element ID
 */
function generateElementId(prefix: string, index: number, key: string): string {
  return `${prefix}-${index}-${key}`;
}

/**
 * Convert FormControlOption to Select option format
 */
function convertOptions(
  options: FormControlOption[],
): Array<{ label: string; value: string }> {
  return options.map((opt) => ({
    label: opt.label,
    value: opt.value,
  }));
}

/**
 * Convert a single FormControl to json-render element(s)
 *
 * Returns the main element and any auxiliary elements (labels, help text, etc.)
 */
function convertControlToElements(
  control: FormControl,
  id: string,
  session: FormSession | undefined,
  componentMap: Record<string, string>,
): Array<{ id: string; element: JsonRenderElement }> {
  const elements: Array<{ id: string; element: JsonRenderElement }> = [];
  const componentType =
    componentMap[control.type] || componentMap["text"] || "Input";

  // Get current value from session if available
  const fieldState = session?.fields?.[control.key];
  const currentValue = fieldState?.value ?? control.defaultValue ?? "";

  // Build props based on control type
  const props: Record<string, unknown> = {
    name: control.key,
    label: control.label,
    placeholder: control.ui?.placeholder || "",
    required: control.required ?? false,
    disabled: control.readonly ?? false,
    value: currentValue,
  };

  // Add type-specific props and data binding
  const inputType = INPUT_TYPE_MAP[control.type];
  if (inputType) {
    props.type = inputType;
  }

  // Data binding path for json-render
  props.valuePath = `$data.${control.key}`;
  props.onChangePath = `$data.${control.key}`;

  switch (control.type) {
    case "email":
    case "password":
    case "tel":
    case "url":
    case "search":
    case "color":
      // HTML5 input types - already set via INPUT_TYPE_MAP
      break;

    case "number":
    case "range":
    case "slider":
      if (control.min !== undefined) props.min = control.min;
      if (control.max !== undefined) props.max = control.max;
      if (control.type === "range" || control.type === "slider") {
        props.step = control.step || 1;
      }
      break;

    case "boolean":
    case "switch":
      props.checked = currentValue === true;
      props.checkedPath = `$data.${control.key}`;
      break;

    case "select":
    case "multiselect":
      if (control.options) {
        props.options = convertOptions(control.options);
      }
      props.multiple = control.multiple || control.type === "multiselect";
      break;

    case "radio":
      if (control.options) {
        props.options = convertOptions(control.options);
      }
      break;

    case "checkbox":
    case "checkboxgroup":
      if (control.options) {
        props.options = convertOptions(control.options);
      }
      props.multiple = control.multiple || control.type === "checkboxgroup";
      break;

    case "date":
    case "datetime":
    case "time":
      // Date/time pickers - type already set
      break;

    case "file":
    case "image":
      if (control.file?.accept) props.accept = control.file.accept.join(",");
      if (control.file?.maxSize) props.maxSize = control.file.maxSize;
      if (control.file?.maxFiles) props.multiple = control.file.maxFiles > 1;
      if (control.type === "image") {
        props.accept = "image/*";
      }
      break;

    case "textarea":
      props.rows = control.rows || 4;
      break;

    case "richtext":
    case "markdown":
      // Rich text editors
      break;
  }

  // Add validation props
  if (control.pattern) props.pattern = control.pattern;
  if (control.minLength !== undefined) props.minLength = control.minLength;
  if (control.maxLength !== undefined) props.maxLength = control.maxLength;

  // Add help text
  if (control.ui?.helpText || control.description) {
    props.helpText = control.ui?.helpText || control.description;
  }

  // Add error state if field is invalid
  if (fieldState?.status === "invalid" && fieldState.error) {
    props.error = fieldState.error;
  }

  // Create field wrapper (Label + Input)
  const fieldWrapperId = `${id}-wrapper`;
  const fieldChildren: string[] = [];

  // Add label if not hidden
  if (!control.hidden) {
    const labelId = `${id}-label`;
    elements.push({
      id: labelId,
      element: {
        type: "Label",
        props: {
          htmlFor: control.key,
          children: control.label + (control.required ? " *" : ""),
        },
        children: [],
      },
    });
    fieldChildren.push(labelId);
  }

  // Add the main input element
  const inputId = `${id}-input`;
  elements.push({
    id: inputId,
    element: {
      type: componentType,
      props,
      children: [],
    },
  });
  fieldChildren.push(inputId);

  // Add help text if present
  if (control.ui?.helpText) {
    const helpId = `${id}-help`;
    elements.push({
      id: helpId,
      element: {
        type: "Text",
        props: {
          variant: "caption",
          children: control.ui.helpText,
        },
        children: [],
      },
    });
    fieldChildren.push(helpId);
  }

  // Create the field wrapper
  elements.push({
    id: fieldWrapperId,
    element: {
      type: "FormField",
      props: {
        name: control.key,
        error: fieldState?.status === "invalid" ? fieldState.error : undefined,
      },
      children: fieldChildren,
    },
  });

  // Add conditional visibility if dependsOn is set
  if (control.dependsOn) {
    const wrapperElement = elements.find((e) => e.id === fieldWrapperId);
    if (wrapperElement) {
      wrapperElement.element.visible = {
        path: `$data.${control.dependsOn.field}`,
        operator: control.dependsOn.condition === "exists" ? "exists" : "eq",
        value: control.dependsOn.value,
      };
    }
  }

  return elements;
}

/**
 * Convert a FormDefinition to a json-render spec
 *
 * This transforms the plugin-form definition into a JSON spec that can be
 * rendered by json-render's Renderer component.
 *
 * @param form - The form definition to convert
 * @param options - Conversion options
 * @returns A json-render spec
 *
 * @example
 * ```typescript
 * const spec = toJsonRenderSpec(registrationForm, {
 *   catalog: '@json-render/react',
 *   session: currentSession,
 *   layout: 'card',
 *   includeSubmit: true,
 *   submitLabel: 'Register'
 * });
 * ```
 */
export function toJsonRenderSpec(
  form: FormDefinition,
  options: ToJsonRenderSpecOptions,
): JsonRenderSpec {
  const {
    catalog,
    session,
    data = {},
    layout = "vertical",
    includeSubmit = true,
    submitLabel = "Submit",
    elementPrefix = "form",
  } = options;

  // Resolve catalog config
  const catalogConfig: JsonRenderCatalogConfig =
    typeof catalog === "string" ? { catalog, schema: "flat" } : catalog;

  const componentMap = {
    ...DEFAULT_COMPONENT_MAP,
    ...catalogConfig.componentMap,
  };

  const elements: Record<string, JsonRenderElement> = {};
  const rootChildren: string[] = [];

  // Create form container
  const containerId = `${elementPrefix}-container`;

  // Add form header if form has name/description
  if (form.name || form.description) {
    const headerId = `${elementPrefix}-header`;
    const headerChildren: string[] = [];

    if (form.name) {
      const titleId = `${headerId}-title`;
      elements[titleId] = {
        type: "Heading",
        props: { level: 1, children: form.name },
        children: [],
      };
      headerChildren.push(titleId);
    }

    if (form.description) {
      const descId = `${headerId}-desc`;
      elements[descId] = {
        type: "Text",
        props: { variant: "body", children: form.description },
        children: [],
      };
      headerChildren.push(descId);
    }

    elements[headerId] = {
      type: "Stack",
      props: { gap: "sm", className: "form-header" },
      children: headerChildren,
    };
    rootChildren.push(headerId);
  }

  // Group controls by section
  const controlsBySection = new Map<string | undefined, FormControl[]>();
  for (const control of form.controls) {
    const section = control.ui?.section;
    if (!controlsBySection.has(section)) {
      controlsBySection.set(section, []);
    }
    controlsBySection.get(section)!.push(control);
  }

  // Process sections and controls
  const sections = Array.from(controlsBySection.entries()).sort((a, b) => {
    // Sort sections - undefined (no section) comes last
    if (a[0] === undefined) return 1;
    if (b[0] === undefined) return -1;
    return (a[0] || "").localeCompare(b[0] || "");
  });

  const formFieldsId = `${elementPrefix}-fields`;
  const formFieldsChildren: string[] = [];

  for (const [sectionName, controls] of sections) {
    // Sort controls by order
    const sortedControls = [...controls].sort((a, b) => {
      const orderA = a.ui?.order ?? Infinity;
      const orderB = b.ui?.order ?? Infinity;
      return orderA - orderB;
    });

    const sectionChildren: string[] = [];

    // Add section header if present
    if (sectionName) {
      const sectionHeaderId = `${elementPrefix}-section-${sectionName}`;
      elements[sectionHeaderId] = {
        type: "Heading",
        props: { level: 2, children: sectionName },
        children: [],
      };
      sectionChildren.push(sectionHeaderId);
    }

    // Convert controls to elements
    for (let i = 0; i < sortedControls.length; i++) {
      const control = sortedControls[i];
      const controlId = generateElementId(elementPrefix, i, control.key);
      const controlElements = convertControlToElements(
        control,
        controlId,
        session,
        componentMap,
      );

      for (const { id, element } of controlElements) {
        elements[id] = element;
      }

      // Add wrapper to section
      const wrapperId = `${controlId}-wrapper`;
      sectionChildren.push(wrapperId);
    }

    // Create section container if there are multiple sections
    if (sectionName || sections.length > 1) {
      const sectionContainerId = sectionName
        ? `${elementPrefix}-section-container-${sectionName}`
        : `${elementPrefix}-section-container-default`;

      elements[sectionContainerId] = {
        type: "Stack",
        props: { gap: "md", className: "form-section" },
        children: sectionChildren,
      };
      formFieldsChildren.push(sectionContainerId);
    } else {
      formFieldsChildren.push(...sectionChildren);
    }
  }

  // Create form fields container
  elements[formFieldsId] = {
    type: "Stack",
    props: { gap: "lg", className: "form-fields" },
    children: formFieldsChildren,
  };
  rootChildren.push(formFieldsId);

  // Add progress indicator if session exists
  if (session) {
    const filledCount = Object.values(session.fields).filter(
      (f) => f.status === "filled",
    ).length;
    const requiredCount = form.controls.filter((c) => c.required).length;
    const progress =
      requiredCount > 0 ? Math.round((filledCount / requiredCount) * 100) : 100;

    const progressId = `${elementPrefix}-progress`;
    elements[progressId] = {
      type: "Progress",
      props: {
        value: progress,
        label: `Progress: ${filledCount}/${requiredCount} required fields`,
      },
      children: [],
    };
    rootChildren.unshift(progressId); // Add at the beginning
  }

  // Add submit button if requested
  if (includeSubmit) {
    const submitId = `${elementPrefix}-submit`;
    elements[submitId] = {
      type: "Button",
      props: {
        type: "submit",
        variant: "primary",
        children: submitLabel,
        disabled: session?.status !== "ready",
      },
      children: [],
    };
    rootChildren.push(submitId);
  }

  // Create the root container based on layout
  const layoutProps: Record<string, unknown> = {
    className: `form-${form.id}`,
  };

  switch (layout) {
    case "card":
      elements[containerId] = {
        type: "Card",
        props: { ...layoutProps, padding: "lg" },
        children: rootChildren,
      };
      break;
    case "wizard":
      elements[containerId] = {
        type: "Wizard",
        props: { ...layoutProps, currentStep: 0 },
        children: rootChildren,
      };
      break;
    case "horizontal":
      elements[containerId] = {
        type: "Row",
        props: { ...layoutProps, gap: "md", wrap: true },
        children: rootChildren,
      };
      break;
    case "vertical":
    default:
      elements[containerId] = {
        type: "Stack",
        props: { ...layoutProps, gap: "md" },
        children: rootChildren,
      };
  }

  // Build final spec
  const spec: JsonRenderSpec = {
    root: containerId,
    elements,
    meta: {
      formId: form.id,
      formName: form.name,
      version: form.version || 1,
      generatedAt: Date.now(),
    },
  };

  return spec;
}

// ============================================================================
// SESSION DATA BINDING
// ============================================================================

/**
 * Convert a FormSession to json-render data binding format
 *
 * This creates the $data object that json-render uses for dynamic values.
 *
 * @param session - The form session
 * @param form - The form definition
 * @returns Data object for json-render binding
 */
export function sessionToJsonRenderData(
  session: FormSession,
  form: FormDefinition,
): Record<string, unknown> {
  const data: Record<string, unknown> = {
    form: {
      id: session.formId,
      status: session.status,
      progress: calculateProgress(session, form),
      isDirty: Object.values(session.fields).some((f) => f.status !== "empty"),
      isComplete: session.status === "ready" || session.status === "submitted",
    },
    fields: {},
  };

  // Add field values
  for (const [key, fieldState] of Object.entries(session.fields)) {
    (data.fields as Record<string, unknown>)[key] = {
      value: fieldState.value,
      status: fieldState.status,
      confidence: fieldState.confidence,
      error: fieldState.error,
    };
  }

  // Add values for direct binding
  for (const control of form.controls) {
    const fieldState = session.fields[control.key];
    if (fieldState?.value !== undefined) {
      data[control.key] = fieldState.value;
    }
  }

  return data;
}

/**
 * Calculate form completion progress
 */
function calculateProgress(session: FormSession, form: FormDefinition): number {
  const requiredControls = form.controls.filter((c) => c.required);
  if (requiredControls.length === 0) return 100;

  const filledRequired = requiredControls.filter(
    (c) => session.fields[c.key]?.status === "filled",
  ).length;

  return Math.round((filledRequired / requiredControls.length) * 100);
}

// ============================================================================
// VALIDATION
// ============================================================================

/**
 * Validate a json-render spec against expected structure
 *
 * Performs basic validation to ensure the spec is well-formed.
 *
 * @param spec - The spec to validate
 * @returns Validation result
 */
export function validateJsonRenderSpec(spec: JsonRenderSpec): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Check root exists
  if (!spec.root) {
    errors.push("Spec must have a root element ID");
  } else if (!spec.elements[spec.root]) {
    errors.push(`Root element "${spec.root}" not found in elements`);
  }

  // Check all children references exist
  for (const [id, element] of Object.entries(spec.elements)) {
    for (const childId of element.children) {
      if (!spec.elements[childId]) {
        errors.push(`Element "${id}" references unknown child "${childId}"`);
      }
    }

    // Check visibility condition if present
    if (element.visible) {
      if (!element.visible.path) {
        errors.push(`Element "${id}" has visibility condition without path`);
      }
      if (!element.visible.operator) {
        errors.push(
          `Element "${id}" has visibility condition without operator`,
        );
      }
    }
  }

  // Check for circular references (simple check)
  const visited = new Set<string>();
  function checkCircular(id: string, path: string[]): boolean {
    if (path.includes(id)) {
      errors.push(`Circular reference detected: ${[...path, id].join(" -> ")}`);
      return false;
    }

    if (visited.has(id)) return true;
    visited.add(id);

    const element = spec.elements[id];
    if (element) {
      for (const childId of element.children) {
        if (!checkCircular(childId, [...path, id])) {
          return false;
        }
      }
    }

    return true;
  }

  if (spec.root) {
    checkCircular(spec.root, []);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ============================================================================
// FLUENT API EXTENSION
// ============================================================================

/**
 * Mixin to add json-render methods to FormBuilder
 *
 * Usage:
 * ```typescript
 * import { withJsonRender } from '@elizaos/plugin-form/json-render';
 *
 * const ExtendedFormBuilder = withJsonRender(FormBuilder);
 *
 * const spec = ExtendedFormBuilder.create('myForm')
 *   .name('My Form')
 *   .control(C.text('name').required())
 *   .toJsonRenderSpec({ catalog: '@json-render/react' });
 * ```
 */
export function withJsonRender<T extends abstract new (...args: any[]) => any>(
  Base: T,
) {
  abstract class JsonRenderMixin extends Base {
    /**
     * Export this form definition as a json-render spec
     *
     * @param options - Spec generation options
     * @returns json-render spec
     */
    abstract toJsonRenderSpec(options: ToJsonRenderSpecOptions): JsonRenderSpec;
  }

  return JsonRenderMixin;
}

// ============================================================================
// EXPORTS
// ============================================================================

export type {
  JsonRenderSpec,
  JsonRenderElement,
  JsonRenderVisibilityCondition,
  JsonRenderCatalogConfig,
  ToJsonRenderSpecOptions,
};
