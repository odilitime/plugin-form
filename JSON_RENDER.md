# json-render Integration for @elizaos/plugin-form

This module enables [json-render](https://json-render.dev) support for the plugin-form system, allowing forms to be rendered visually while maintaining agent guardrails.

## How It Works (Hybrid Architecture)

The integration creates a **bidirectional flow** between visual forms and conversational forms:

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│   Agent     │─────▶│ json-render  │─────▶│  Frontend   │
│  (Plugin)   │      │    Spec      │      │    (UI)     │
└─────────────┘      └──────────────┘      └─────────────┘
       ▲                                           │
       │         Form Values                       │
       └───────────────────────────────────────────┘
```

**Flow:**

1. **Agent generates spec** from FormDefinition via `toJsonRenderSpec()`
2. **Spec sent to frontend** via message metadata
3. **Frontend renders** the form using `@json-render/react` Renderer
4. **User fills form visually** and submits
5. **Values sent back** to agent via `FORM_UI_SUBMIT` action
6. **Agent validates** via existing FormService (guardrails!)
7. **Agent responds** conversationally about missing fields or completion

**Key Point:** The agent ALWAYS maintains control through:

- Field validation (same rules apply)
- Session management (same FormSession)
- Progress tracking (same completion logic)
- Hooks and lifecycle (same onSubmit, onFieldChange)

## Installation

```bash
# Install json-render for React
npm install @json-render/react

# Or for React Native
npm install @json-render/react-native
```

## Quick Start

### 1. Define Your Form (Same as Before)

```typescript
import { Form, C } from "@elizaos/plugin-form";

const myForm = Form.create("contact")
  .name("Contact Form")
  .control(C.email("email").required().ask("What is your email?"))
  .control(C.text("name").required())
  .control(C.text("message").required())
  .onSubmit("handle_contact")
  .build();
```

### 2. Register Form

```typescript
const formService = runtime.getService("FORM") as FormService;
formService.registerForm(myForm);
```

### 3. User Says "Show Form"

The `SHOW_FORM_UI` action automatically:

- Detects active session or starts new one
- Generates json-render spec
- Sends it to frontend via metadata

### 4. Frontend Renders

```tsx
import { Renderer } from "@json-render/react";

function ChatMessage({ message }) {
  if (message.metadata?.type === "json_render_form") {
    const { spec, sessionId, formId } = message.metadata;

    return (
      <Renderer
        spec={spec}
        registry={myRegistry}
        onSubmit={(values) => {
          // Send values back to agent
          sendMessage({
            type: "form_submit",
            formId,
            sessionId,
            values,
          });
        }}
      />
    );
  }
  return <Text>{message.text}</Text>;
}
```

### 5. Agent Validates & Responds

The `FORM_UI_SUBMIT` action:

- Receives submitted values
- Validates each field (same validation as conversational!)
- Updates FormSession
- Responds conversationally:
  - "Thanks! Saved 2 fields. I still need: Message"
  - Or: "Great! Form complete. Say 'submit' to finalize."

## Agent Actions

### SHOW_FORM_UI

Generates and displays json-render spec for current form.

**Trigger phrases:**

- "show form"
- "open form"
- "form interface"
- "ui"

**Response:** Message with `metadata.type = 'json_render_form'`

### FORM_UI_SUBMIT

Processes form submission from UI.

**Trigger:** Message with `type: 'form_submit'`

**Behavior:**

- Validates each submitted value
- Updates session
- Returns validation errors or progress update
- Maintains conversational context

## Frontend Integration

### React Component

```tsx
import { Renderer } from "@json-render/react";
import { useCallback } from "react";

interface FormMessage {
  metadata: {
    type: "json_render_form";
    spec: JsonRenderSpec;
    data: Record<string, unknown>;
    formId: string;
    sessionId: string;
  };
}

export function FormMessage({ message }: { message: FormMessage }) {
  const { spec, data, formId, sessionId } = message.metadata;

  const handleSubmit = useCallback(
    async (values: Record<string, unknown>) => {
      // Send back to agent - FORM_UI_SUBMIT action will handle it
      await sendAgentMessage({
        type: "form_submit",
        formId,
        sessionId,
        values,
      });
    },
    [formId, sessionId],
  );

  return (
    <div className="form-container">
      <Renderer
        spec={spec}
        data={data}
        registry={componentRegistry}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
```

### Handling Partial Submissions

Users can submit partial forms. The agent will:

1. Save valid fields
2. Report which fields are still needed
3. Accept remaining fields conversationally OR via more UI submissions

```typescript
// Agent response after partial submission
{
  text: "Thanks! I've saved your email and name. I still need: Message.",
  metadata: {
    type: "form_partial",
    missingFields: ["message"],
    canContinueInChat: true
  }
}
```

## API Reference

### `toJsonRenderSpec(form, options)`

Converts FormDefinition to json-render spec.

```typescript
const spec = toJsonRenderSpec(myForm, {
  catalog: "@json-render/react",
  session: currentSession, // Optional - populates current values
  layout: "card", // 'vertical' | 'horizontal' | 'card' | 'wizard'
  includeSubmit: true,
  submitLabel: "Send Message",
});
```

### `sessionToJsonRenderData(session, form)`

Creates data binding for json-render.

```typescript
const data = sessionToJsonRenderData(session, myForm);
// Returns: { form: {...}, fields: {...}, email: '...', name: '...' }
```

### FormBuilder.toJsonRenderSpec()

Fluent API:

```typescript
const spec = Form.create("contact")
  .control(C.email("email").required())
  .toJsonRenderSpec({ catalog: "@json-render/react" });
```

## Comprehensive Component Mappings (200+ Components)

The integration includes mappings for **ALL** major UI frameworks and schemas:

### Import Mappings

```typescript
import {
  // Standard form inputs (40+ types)
  FORM_INPUT_COMPONENT_MAP,

  // A2UI - Google's Agent-to-User (20+ components)
  A2UI_COMPONENT_MAP,

  // Adaptive Cards - Microsoft (15+ components)
  ADAPTIVE_CARDS_COMPONENT_MAP,

  // AG-UI - CopilotKit (40+ components)
  AGUI_COMPONENT_MAP,

  // OpenAPI Schema types (20+ mappings)
  OPENAPI_COMPONENT_MAP,

  // Display components (50+ types)
  DISPLAY_COMPONENT_MAP,

  // Layout containers (20+ layouts)
  LAYOUT_COMPONENT_MAP,

  // Action components (30+ actions)
  ACTION_COMPONENT_MAP,

  // Navigation (15+ components)
  NAVIGATION_COMPONENT_MAP,

  // Feedback/Status (25+ components)
  FEEDBACK_COMPONENT_MAP,

  // Form-specific (15+ components)
  FORM_COMPONENT_MAP,

  // Combined default (all of above)
  DEFAULT_COMPONENT_MAP,
} from "@elizaos/plugin-form";
```

---

### Standard Form Inputs (`FORM_INPUT_COMPONENT_MAP`)

#### Text Inputs (7 types)

| Form Type  | Component     | HTML Type  |
| ---------- | ------------- | ---------- |
| `text`     | `Input`       | `text`     |
| `email`    | `Input`       | `email`    |
| `password` | `Input`       | `password` |
| `tel`      | `Input`       | `tel`      |
| `url`      | `Input`       | `url`      |
| `search`   | `Input`       | `search`   |
| `color`    | `ColorPicker` | `color`    |

#### Number Inputs (3 types)

| Form Type | Component     | Features             |
| --------- | ------------- | -------------------- |
| `number`  | `NumberInput` | min/max validation   |
| `range`   | `Slider`      | step support         |
| `slider`  | `Slider`      | alternative to range |

#### Boolean / Toggles (3 types)

| Form Type | Component  |
| --------- | ---------- |
| `boolean` | `Checkbox` |
| `switch`  | `Switch`   |
| `toggle`  | `Toggle`   |

#### Selection (8 types)

| Form Type       | Component        | Notes               |
| --------------- | ---------------- | ------------------- |
| `select`        | `Select`         | Single selection    |
| `multiselect`   | `MultiSelect`    | Multiple selection  |
| `combobox`      | `ComboBox`       | Searchable select   |
| `autocomplete`  | `Autocomplete`   | Type-ahead search   |
| `radio`         | `RadioGroup`     | Radio buttons       |
| `radiocard`     | `RadioCardGroup` | Card-style radio    |
| `checkbox`      | `Checkbox`       | Single checkbox     |
| `checkboxgroup` | `CheckboxGroup`  | Multiple checkboxes |
| `checklist`     | `CheckList`      | List of checkboxes  |

#### Dates (6 types)

| Form Type   | Component         |
| ----------- | ----------------- |
| `date`      | `DatePicker`      |
| `datetime`  | `DateTimePicker`  |
| `time`      | `TimePicker`      |
| `daterange` | `DateRangePicker` |
| `timerange` | `TimeRangePicker` |

#### Files (8 types)

| Form Type  | Component        | Notes            |
| ---------- | ---------------- | ---------------- |
| `file`     | `FileUpload`     | Any file type    |
| `image`    | `ImageUpload`    | Images only      |
| `images`   | `ImageGallery`   | Multiple images  |
| `avatar`   | `AvatarUpload`   | Profile pictures |
| `document` | `DocumentUpload` | PDF, DOC, etc    |
| `video`    | `VideoUpload`    | Video files      |
| `audio`    | `AudioUpload`    | Audio files      |

#### Long Text (5 types)

| Form Type  | Component        | Notes               |
| ---------- | ---------------- | ------------------- |
| `textarea` | `TextArea`       | Multi-line text     |
| `richtext` | `RichTextEditor` | WYSIWYG editor      |
| `markdown` | `MarkdownEditor` | Markdown editor     |
| `code`     | `CodeEditor`     | Syntax highlighting |
| `json`     | `JsonEditor`     | JSON editor         |

#### Range / Rating (3 types)

| Form Type | Component    |
| --------- | ------------ |
| `range`   | `Slider`     |
| `slider`  | `Slider`     |
| `rating`  | `Rating`     |
| `star`    | `StarRating` |

#### Specialized Inputs (5 types)

| Form Type   | Component      | Use Case           |
| ----------- | -------------- | ------------------ |
| `signature` | `SignaturePad` | Digital signatures |
| `otp`       | `OTPInput`     | One-time passwords |
| `pin`       | `PinInput`     | PIN codes          |
| `captcha`   | `Captcha`      | Bot protection     |
| `hidden`    | `HiddenInput`  | Hidden form data   |

---

### A2UI Components (`A2UI_COMPONENT_MAP`)

Google's Agent-to-User Interaction Protocol

#### Layout

- `column` → `Column`
- `row` → `Row`
- `stack` → `Stack`
- `spacer` → `Spacer`
- `divider` → `Divider`
- `scroll` → `ScrollView`

#### Display

- `text` → `Text`
- `heading` → `Heading`
- `subheading` → `Subheading`
- `caption` → `Caption`
- `code` → `CodeBlock`
- `quote` → `Blockquote`

#### Media

- `image` → `Image`
- `icon` → `Icon`
- `avatar` → `Avatar`
- `badge` → `Badge`

#### A2UI Inputs

- `textinput` → `TextInput`
- `numberinput` → `NumberInput`
- `datetimeinput` → `DateTimeInput`
- `switchinput` → `SwitchInput`
- `selectioninput` → `SelectionInput`

#### Actions

- `button` → `Button`
- `link` → `Link`
- `chip` → `Chip`

#### Feedback

- `progress` → `ProgressIndicator`
- `loading` → `LoadingIndicator`
- `skeleton` → `Skeleton`

---

### Adaptive Cards Components (`ADAPTIVE_CARDS_COMPONENT_MAP`)

Microsoft's platform-agnostic UI format

#### Containers

- `adaptivecard` → `AdaptiveCard`
- `container` → `Container`
- `columnset` → `ColumnSet`
- `column` → `Column`
- `factset` → `FactSet`
- `table` → `Table`

#### Elements

- `textblock` → `TextBlock`
- `image` → `Image`
- `media` → `Media`
- `richtextblock` → `RichTextBlock`

#### Adaptive Inputs

- `inputtext` → `Input.Text`
- `inputnumber` → `Input.Number`
- `inputdate` → `Input.Date`
- `inputtime` → `Input.Time`
- `inputtoggle` → `Input.Toggle`
- `inputchoiceset` → `Input.ChoiceSet`

#### Adaptive Actions

- `actionsubmit` → `Action.Submit`
- `actionopenurl` → `Action.OpenUrl`
- `actionshowcard` → `Action.ShowCard`
- `actionexecute` → `Action.Execute`
- `actiontogglevisibility` → `Action.ToggleVisibility`

---

### AG-UI Components (`AGUI_COMPONENT_MAP`)

CopilotKit's Agent User Interaction Protocol

#### Layout (9 components)

- `container`, `card`, `section`, `row`, `column`
- `grid`, `list`, `table`

#### Typography (4 components)

- `text`, `heading`, `subheading`, `code`

#### Data Display (6 components)

- `metric`, `stat`, `chart`, `graph`, `timeline`, `calendar`

#### Feedback (8 components)

- `alert`, `toast`, `notification`, `badge`, `tag`, `pill`, `progress`, `spinner`, `skeleton`

#### Interactive (11 components)

- `button`, `buttonGroup`, `menu`, `dropdown`, `modal`, `drawer`, `popover`, `tooltip`, `accordion`, `tabs`, `stepper`, `breadcrumb`, `pagination`

#### Form (11 components)

- `form`, `formfield`, `input`, `textarea`, `select`, `multiselect`, `datepicker`, `switch`, `checkbox`, `radiogroup`, `slider`, `filedrop`

---

### OpenAPI Schema Mappings (`OPENAPI_COMPONENT_MAP`)

#### Primitive Types

- `string` → `StringField`
- `integer` → `NumberField`
- `number` → `NumberField`
- `boolean` → `BooleanField`
- `array` → `ArrayField`
- `object` → `ObjectField`

#### String Formats

- `string-email` → `EmailField`
- `string-uri` → `UrlField`
- `string-uuid` → `UuidField`
- `string-date` → `DateField`
- `string-datetime` → `DateTimeField`
- `string-password` → `PasswordField`
- `string-binary` → `FileField`
- `string-byte` → `Base64Field`

#### Number Formats

- `number-float` → `FloatField`
- `number-double` → `DoubleField`
- `integer-int32` → `Int32Field`
- `integer-int64` → `Int64Field`

---

### Display Components (`DISPLAY_COMPONENT_MAP`)

50+ display-only UI elements

#### Typography (10)

`text`, `heading`, `title`, `subtitle`, `paragraph`, `caption`, `label`, `code`, `pre`, `blockquote`

#### Media (7)

`image`, `icon`, `avatar`, `video`, `audio`, `carousel`, `gallery`

#### Data Display (10)

`metric`, `stat`, `kpi`, `chart`, `graph`, `sparkline`, `table`, `datagrid`, `list`, `timeline`, `calendar`, `map`, `tree`

#### Status (5)

`badge`, `tag`, `pill`, `status`, `dot`, `trend`

#### Feedback (8)

`alert`, `banner`, `toast`, `notification`, `message`, `callout`, `infobox`, `tooltip`, `popover`

#### Loading (5)

`spinner`, `loader`, `skeleton`, `shimmer`, `progress`, `stepprogress`

---

### Layout Containers (`LAYOUT_COMPONENT_MAP`)

20+ layout options

#### Basic Layouts

`vertical` (Stack), `horizontal` (Row), `grid`, `flex`, `box`

#### Containers

`card`, `container`, `box`, `panel`, `sheet`, `page`, `section`

#### Navigation Layouts

`tabs`, `accordion`, `collapsible`, `wizard`, `stepper`, `breadcrumbs`, `pagination`

#### Complex Layouts

`sidebar`, `splitpane`, `resizable`, `drawer`, `modal`, `dialog`, `popover`, `dropdown`, `menu`, `navbar`, `header`, `footer`, `aside`, `main`

#### Responsive

`responsive`, `breakpoint`, `hidden`, `visible`

---

### Action Components (`ACTION_COMPONENT_MAP`)

30+ interactive actions

#### Buttons (7)

`button`, `iconbutton`, `buttongroup`, `splitbutton`, `menubutton`, `actionbutton`, `fab`

#### Links (4)

`link`, `externallink`, `navigationlink`, `anchor`

#### Selection Actions

`menu`, `contextmenu`, `menubar`, `toolbar`, `commandbar`

#### Toggle Actions

`toggle`, `togglebutton`, `segmentedcontrol`

#### Form Actions

`submit`, `reset`, `cancel`, `save`, `delete`, `edit`, `add`, `remove`

#### Upload/Download

`upload`, `download`, `import`, `export`

#### Navigation

`back`, `next`, `previous`, `close`, `expand`, `collapse`

---

### Navigation Components (`NAVIGATION_COMPONENT_MAP`)

#### Lists

`list`, `listitem`, `navlist`, `navitem`

#### Tree

`tree`, `treeitem`, `treenode`

#### Menu

`menu`, `menulist`, `menuitem`, `submenu`

#### Tabs

`tabs`, `tablist`, `tab`, `tabpanel`

#### Breadcrumbs

`breadcrumbs`, `breadcrumbitem`

#### Pagination

`pagination`, `pager`, `pageitem`

#### Steps

`steps`, `step`, `stepper`

#### Links

`link`, `navlink`, `routerlink`

---

### Feedback Components (`FEEDBACK_COMPONENT_MAP`)

#### Alerts (7)

`alert`, `banner`, `callout`, `message`, `notice`, `warning`, `error`, `success`, `info`

#### Notifications (3)

`toast`, `notification`, `snackbar`

#### Dialogs (6)

`dialog`, `modal`, `drawer`, `sheet`, `overlay`, `backdrop`

#### Progress (6)

`progress`, `progressbar`, `circularprogress`, `linearprogress`, `stepprogress`, `spinner`, `loader`, `loading`

#### Skeleton (2)

`skeleton`, `placeholder`, `shimmer`

#### Empty States (4)

`empty`, `nodata`, `notfound`, `errorboundary`

---

### Form-Specific Components (`FORM_COMPONENT_MAP`)

- `field` → `FormField`
- `fieldgroup` → `FieldGroup`
- `fieldset` → `FieldSet`
- `fieldarray` → `FieldArray`
- `label` → `Label`
- `helptext` → `HelpText`
- `hint` → `Hint`
- `error` → `ErrorMessage`
- `errortext` → `ErrorText`
- `section` → `Section`
- `divider` → `Divider`
- `separator` → `Separator`
- `spacer` → `Spacer`
- `submit` → `SubmitButton`
- `reset` → `ResetButton`

---

### Custom Components

Override any mapping or add your own:

```typescript
const spec = toJsonRenderSpec(myForm, {
  catalog: {
    catalog: "@json-render/react",
    componentMap: {
      // Override defaults
      text: "CustomTextInput",
      email: "CustomEmailInput",
      boolean: "CustomToggle",
      select: "CustomSelect",

      // Add custom types
      solana_address: "SolanaAddressInput",
      evm_address: "EVMAddressInput",
      ens_name: "ENSInput",
      nft_collection: "NFTCollectionSelector",
      token_amount: "TokenAmountInput",

      // Use specialized components
      phone: "PhoneInput",
      address: "AddressAutocomplete",
      country: "CountrySelect",
      currency: "CurrencySelector",
    },
  },
});
```

## UI Hints for Visual Forms

```typescript
// Text input with full UI hints
C.text("username")
  .required()
  .label("Username")
  .placeholder("john_doe")
  .helpText("3-20 characters, lowercase only")
  .section("Account Info") // Groups fields
  .order(1); // Order within section

// Textarea with rows
C.field("bio")
  .type("textarea")
  .label("Bio")
  .rows(6) // Number of rows for textarea
  .placeholder("Tell us about yourself...");

// Range slider with step
C.number("rating").type("range").label("Rating").min(1).max(10).step(0.5); // Step increment

// Switch toggle
C.boolean("notifications").type("switch").label("Enable Notifications");

// Multi-select
C.field("interests")
  .type("multiselect")
  .label("Interests")
  .options([
    { value: "coding", label: "Coding" },
    { value: "design", label: "Design" },
    { value: "music", label: "Music" },
  ]);

// Color picker
C.field("themeColor").type("color").label("Theme Color");

// Rich text editor
C.field("content").type("richtext").label("Content");
```

## Layout Options

```typescript
// Vertical stack (default)
{
  layout: "vertical";
}

// Card container
{
  layout: "card";
}

// Horizontal row
{
  layout: "horizontal";
}

// Step wizard
{
  layout: "wizard";
}
```

## Conditional Fields

Fields with `dependsOn` get visibility conditions:

```typescript
C.text("state").dependsOn("country", "equals", "US");
```

Generates:

```json
{
  "visible": {
    "path": "$data.country",
    "operator": "eq",
    "value": "US"
  }
}
```

## Validation (Guardrails!)

Same validation applies whether user types or uses UI:

```typescript
C.text("username")
  .required()
  .minLength(3)
  .maxLength(20)
  .pattern("^[a-z0-9_]+$");
```

UI submission → Agent validates → Returns errors if invalid:

```typescript
{
  text: "There were some issues:\n- Username: Must be at least 3 characters",
  metadata: {
    type: "form_validation_errors",
    errors: ["Username: Must be at least 3 characters"]
  }
}
```

## Complete Example

See `examples/json-render-example.ts` for:

- Form with UI hints
- Frontend submission handling
- Bidirectional flow demonstration

## Architecture Benefits

1. **Agent Maintains Control**: All validation, session management, hooks still work
2. **User Choice**: Type to agent OR use visual form - both feed same session
3. **Incremental**: Can mix UI and conversational - submit partial form, finish in chat
4. **Cross-Platform**: Same form works on web (React) and mobile (React Native)
5. **Type-Safe**: Same TypeScript types throughout

## TypeScript Types

### Core Types

```typescript
import type {
  JsonRenderSpec,
  JsonRenderElement,
  JsonRenderVisibilityCondition,
  ToJsonRenderSpecOptions,
  JsonRenderCatalogConfig,
} from "@elizaos/plugin-form";
```

### All Component Mapping Constants (200+ Components)

```typescript
import {
  // Standard form inputs (40+ types)
  FORM_INPUT_COMPONENT_MAP,

  // A2UI - Google's Agent-to-User (20+ components)
  A2UI_COMPONENT_MAP,

  // Adaptive Cards - Microsoft (15+ components)
  ADAPTIVE_CARDS_COMPONENT_MAP,

  // AG-UI - CopilotKit (40+ components)
  AGUI_COMPONENT_MAP,

  // OpenAPI Schema types (20+ mappings)
  OPENAPI_COMPONENT_MAP,

  // Display components (50+ types)
  DISPLAY_COMPONENT_MAP,

  // Layout containers (20+ layouts)
  LAYOUT_COMPONENT_MAP,

  // Action components (30+ actions)
  ACTION_COMPONENT_MAP,

  // Navigation (15+ components)
  NAVIGATION_COMPONENT_MAP,

  // Feedback/Status (25+ components)
  FEEDBACK_COMPONENT_MAP,

  // Form-specific (15+ components)
  FORM_COMPONENT_MAP,

  // Combined default (all 200+ components)
  DEFAULT_COMPONENT_MAP,

  // HTML input type mappings
  INPUT_TYPE_MAP,
} from "@elizaos/plugin-form";
```

### Control Type Support (All Frameworks)

#### Standard Form Controls (40+ types)

- **Text**: `text`, `email`, `password`, `tel`, `url`, `search`, `color`
- **Numbers**: `number`, `range`, `slider`, `rating`
- **Boolean**: `boolean`, `switch`, `toggle`
- **Selection**: `select`, `multiselect`, `combobox`, `autocomplete`, `radio`, `radiocard`, `checkbox`, `checkboxgroup`, `checklist`
- **Dates**: `date`, `datetime`, `time`, `daterange`, `timerange`
- **Files**: `file`, `image`, `images`, `avatar`, `document`, `video`, `audio`
- **Long Text**: `textarea`, `richtext`, `markdown`, `code`, `json`
- **Specialized**: `signature`, `otp`, `pin`, `captcha`, `hidden`

#### A2UI (Google) - 20+ components

Layout, Display, Media, Inputs, Actions, Feedback

#### Adaptive Cards (Microsoft) - 15+ components

Containers, Elements, Inputs, Actions

#### AG-UI (CopilotKit) - 40+ components

Layout, Typography, Data Display, Feedback, Interactive, Form

#### OpenAPI Schema - 20+ mappings

Primitives, String formats, Number formats

#### Display - 50+ components

Typography, Media, Data Display, Status, Feedback, Loading

#### Layout - 20+ containers

Basic, Navigation, Complex, Responsive

#### Actions - 30+ components

Buttons, Links, Selection, Toggle, Form, Upload/Download, Navigation

#### Navigation - 15+ components

Lists, Tree, Menu, Tabs, Breadcrumbs, Pagination, Steps

#### Feedback - 25+ components

Alerts, Notifications, Dialogs, Progress, Skeleton, Empty States

## Resources

- [json-render Documentation](https://json-render.dev/docs)
- [json-render React](https://json-render.dev/docs/api/react)
- [Form Plugin Documentation](./README.md)
