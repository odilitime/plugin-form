/**
 * Example: json-render Integration with Registration Form
 *
 * This example demonstrates how to export a plugin-form definition as a
 * json-render spec and render it as a visual UI alongside the conversational
 * interface.
 *
 * ## Setup
 *
 * ```bash
 * npm install @json-render/react
 * ```
 *
 * ## Usage
 *
 * ```typescript
 * import { registrationForm } from './registration-form';
 * import { toJsonRenderSpec } from '@elizaos/plugin-form';
 *
 * // Export form as json-render spec
 * const spec = toJsonRenderSpec(registrationForm, {
 *   catalog: '@json-render/react',
 *   layout: 'card',
 *   includeSubmit: true,
 *   submitLabel: 'Create Account'
 * });
 *
 * // Render with json-render
 * import { Renderer } from '@json-render/react';
 * import { myRegistry } from './my-component-registry';
 *
 * function RegistrationPage() {
 *   const [data, setData] = useState({});
 *
 *   return (
 *     <Renderer
 *       spec={spec}
 *       data={data}
 *       registry={myRegistry}
 *       onChange={setData}
 *     />
 *   );
 * }
 * ```
 */

import type { Plugin, IAgentRuntime } from "@elizaos/core";
import {
  Form,
  C,
  FormService,
  toJsonRenderSpec,
  sessionToJsonRenderData,
} from "../src/index";
import type { FormSubmission, FormSession } from "../src/index";

// ============================================================================
// FORM DEFINITION (same as registration-form.ts but with json-render in mind)
// ============================================================================

/**
 * Registration form with UI hints for json-render.
 *
 * The ui property on controls provides hints for the visual renderer.
 */
export const registrationFormWithUI = Form.create("registration-ui")
  .name("User Registration")
  .description("Create your account to get started")

  // Email - required, with UI hints
  .control(
    C.email("email")
      .required()
      .ask("What's your email address?")
      .example("user@example.com")
      .placeholder("you@example.com")
      .helpText(
        "We'll use this email to log you in and send important notifications.",
      )
      .section("Account Information")
      .order(1),
  )

  // Username - required, with validation
  .control(
    C.text("username")
      .required()
      .minLength(3)
      .maxLength(20)
      .pattern("^[a-z0-9_]+$")
      .ask("Choose a username")
      .example("john_doe")
      .hint("handle", "nickname", "user name")
      .placeholder("john_doe")
      .helpText(
        "3-20 characters, lowercase letters, numbers, and underscores only.",
      )
      .section("Account Information")
      .order(2),
  )

  // Display name - optional
  .control(
    C.text("displayName")
      .label("Display Name")
      .ask("What name should we display?")
      .example("John Doe")
      .placeholder("John Doe")
      .helpText("This is how you will appear to other users.")
      .section("Profile")
      .order(1),
  )

  // Age - required, with minimum
  .control(
    C.number("age")
      .required()
      .min(13)
      .ask("How old are you?")
      .placeholder("25")
      .helpText("You must be at least 13 years old to register.")
      .section("Profile")
      .order(2),
  )

  // Newsletter opt-in - optional boolean
  .control(
    C.boolean("newsletter")
      .label("Subscribe to Newsletter")
      .default(false)
      .ask("Would you like to receive our newsletter?")
      .section("Preferences")
      .order(1),
  )

  // Terms agreement - required boolean
  .control(
    C.boolean("termsAccepted")
      .required()
      .label("I agree to the Terms of Service")
      .ask("Do you agree to our Terms of Service and Privacy Policy?")
      .section("Preferences")
      .order(2),
  )

  // Hooks
  .onStart("registration_ui_started")
  .onSubmit("handle_registration_ui")

  // Settings
  .allowMultiple()

  .build();

// ============================================================================
// JSON RENDER EXAMPLES
// ============================================================================

/**
 * Example 1: Basic spec export
 */
export function getBasicSpec() {
  return toJsonRenderSpec(registrationFormWithUI, {
    catalog: "@json-render/react",
    layout: "vertical",
    includeSubmit: true,
    submitLabel: "Create Account",
  });
}

/**
 * Example 2: Card layout with session data
 */
export function getCardSpec(session: FormSession) {
  return toJsonRenderSpec(registrationFormWithUI, {
    catalog: "@json-render/react",
    layout: "card",
    session,
    includeSubmit: true,
    submitLabel: "Complete Registration",
  });
}

/**
 * Example 3: Custom component mapping
 */
export function getCustomSpec() {
  return toJsonRenderSpec(registrationFormWithUI, {
    catalog: {
      catalog: "@json-render/react",
      componentMap: {
        text: "CustomTextInput",
        email: "CustomEmailInput",
        boolean: "CustomToggle",
        number: "CustomNumberInput",
      },
    },
    layout: "vertical",
    includeSubmit: true,
    submitLabel: "Register",
  });
}

/**
 * Example 4: With live data binding
 */
export function getDataBindingExample(session: FormSession) {
  // Generate the spec
  const spec = toJsonRenderSpec(registrationFormWithUI, {
    catalog: "@json-render/react",
    layout: "card",
    session,
    includeSubmit: true,
    submitLabel: "Update Profile",
  });

  // Generate data for json-render binding
  const data = sessionToJsonRenderData(session, registrationFormWithUI);

  return { spec, data };
}

// ============================================================================
// REACT INTEGRATION EXAMPLE
// ============================================================================

/**
 * Example React component using json-render (pseudo-code)
 *
 * ```tsx
 * import { Renderer } from '@json-render/react';
 * import { myRegistry } from './my-registry';
 * import { registrationFormWithUI } from './json-render-example';
 * import { toJsonRenderSpec, sessionToJsonRenderData } from '@elizaos/plugin-form';
 *
 * function RegistrationForm({ session }) {
 *   // Generate spec from form definition
 *   const spec = toJsonRenderSpec(registrationFormWithUI, {
 *     catalog: '@json-render/react',
 *     layout: 'card',
 *     session,
 *   });
 *
 *   // Get data for binding
 *   const data = sessionToJsonRenderData(session, registrationFormWithUI);
 *
 *   const handleSubmit = async (formData) => {
 *     // Submit to your API
 *     await api.submitRegistration(formData);
 *   };
 *
 *   return (
 *     <div className="registration-page">
 *       <h1>Create Your Account</h1>
 *       <Renderer
 *         spec={spec}
 *         data={data}
 *         registry={myRegistry}
 *         onSubmit={handleSubmit}
 *       />
 *     </div>
 *   );
 * }
 * ```
 */

// ============================================================================
// HOOK HANDLERS
// ============================================================================

export const registrationUIStartedWorker = {
  name: "registration_ui_started",
  validate: async () => true,
  execute: async (runtime: IAgentRuntime, options: any) => {
    const { session } = options;
    runtime.logger.info(
      `[RegistrationUI] New registration started: ${session.entityId}`,
    );

    // You could also trigger a UI update here by emitting an event
    // that your frontend listens for
  },
};

export const handleRegistrationUIWorker = {
  name: "handle_registration_ui",
  validate: async () => true,
  execute: async (runtime: IAgentRuntime, options: any) => {
    const { submission } = options as { submission: FormSubmission };
    const { email, username, displayName, age, newsletter, termsAccepted } =
      submission.values;

    runtime.logger.info("[RegistrationUI] New registration submitted:", {
      email,
      username,
      displayName: displayName || username,
      age,
      newsletter: newsletter ?? false,
      termsAccepted,
    });

    // Store registration data
    await runtime.createMemory({
      entityId: submission.entityId,
      content: {
        text: `User registered via UI: ${username} (${email})`,
        type: "registration_ui",
      },
      roomId: runtime.agentId,
      metadata: {
        email,
        username,
        displayName: displayName || username,
        age,
        newsletter: newsletter ?? false,
        termsAccepted,
        registeredAt: submission.submittedAt,
      },
    });
  },
};

// ============================================================================
// PLUGIN DEFINITION
// ============================================================================

export const jsonRenderExamplePlugin: Plugin = {
  name: "example-json-render",
  description:
    "Example plugin showing json-render integration with plugin-form",
  dependencies: ["form"],

  init: async (runtime: IAgentRuntime) => {
    const formService = runtime.getService("FORM") as FormService;
    if (!formService) {
      runtime.logger.error("[JsonRenderExample] Form service not found");
      return;
    }

    // Register the form
    formService.registerForm(registrationFormWithUI);

    // Register workers
    runtime.registerTaskWorker(registrationUIStartedWorker);
    runtime.registerTaskWorker(handleRegistrationUIWorker);

    // Example: Export spec on init
    const spec = getBasicSpec();
    runtime.logger.info("[JsonRenderExample] Form spec generated:", {
      formId: spec.meta?.formId,
      elementCount: Object.keys(spec.elements).length,
      rootElement: spec.root,
    });

    runtime.logger.info("[JsonRenderExample] Initialized");
  },

  actions: [
    {
      name: "SHOW_REGISTRATION_UI",
      similes: ["UI_REGISTER", "SHOW_FORM"],
      description: "Show the registration form as a visual UI",

      validate: async (runtime, message) => {
        const text = message.content?.text?.toLowerCase() || "";
        return (
          text.includes("show form") ||
          text.includes("ui register") ||
          text.includes("visual form")
        );
      },

      handler: async (runtime, message, state, options, callback) => {
        const formService = runtime.getService("FORM") as FormService;

        try {
          // Start a session
          const session = await formService.startSession(
            "registration-ui",
            message.entityId as any,
            message.roomId as any,
          );

          // Generate the spec
          const spec = getCardSpec(session);

          // You would typically send this to a frontend via websocket/API
          // For now, just log it
          runtime.logger.info("[JsonRenderExample] Generated UI spec:", {
            sessionId: session.id,
            specRoot: spec.root,
            elements: Object.keys(spec.elements),
          });

          await callback?.({
            text: "I've generated a registration form for you. You can view it in the web interface.",
            metadata: {
              type: "json_render_form",
              spec,
              formId: "registration-ui",
              sessionId: session.id,
            },
          });

          return { success: true };
        } catch (error) {
          runtime.logger.error("[JsonRenderExample] Error:", error);
          await callback?.({ text: "Sorry, something went wrong." });
          return { success: false };
        }
      },

      examples: [
        [
          {
            name: "{{user1}}",
            content: { text: "Show me the registration form" },
          },
          {
            name: "{{agentName}}",
            content: { text: "I've generated a registration form for you." },
          },
        ],
      ],
    },
  ],
};

export default jsonRenderExamplePlugin;
