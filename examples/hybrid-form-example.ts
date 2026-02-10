/**
 * Example: Bidirectional json-render Integration
 *
 * This example demonstrates the COMPLETE hybrid flow:
 * 1. Form renders visually via json-render
 * 2. User submits via UI
 * 3. Agent validates and responds conversationally
 * 4. Both UI and conversation share the same FormSession
 *
 * ## Architecture
 *
 * ```
 * User → Frontend (json-render UI) → Agent (FORM_UI_SUBMIT) → FormService
 *                                            ↓
 * User ← Conversation (agent reply) ←──── Validation/Progress
 * ```
 *
 * ## The Key Insight
 *
 * Whether the user types "My email is john@example.com" OR fills a visual
 * form field, the SAME validation, session, and hooks are used.
 *
 * ## Flow Demonstration
 *
 * ### Scenario 1: Pure UI
 * 1. User: "Show me the registration form"
 * 2. Agent: Generates spec → Frontend renders card form
 * 3. User: Fills email, username, clicks Submit
 * 4. Frontend: Sends `{type: 'form_submit', values: {...}}`
 * 5. Agent: FORM_UI_SUBMIT validates → "Great! All fields saved. Say 'submit' to complete"
 * 6. User: "submit"
 * 7. Agent: Executes onSubmit hook
 *
 * ### Scenario 2: Mixed UI + Conversation
 * 1. User: "Show form"
 * 2. Agent: Sends spec
 * 3. User: Fills only email in UI, submits
 * 4. Agent: "Thanks! Saved email. I still need: Username, Age"
 * 5. User: "My username is john_doe" (in chat)
 * 6. Agent: Extracts via form_evaluator → "Got it! Just need Age now"
 * 7. User: Types "25" OR fills remaining UI field
 * 8. Agent: Form complete
 *
 * ## Frontend Integration
 *
 * ```tsx
 * import { Renderer } from '@json-render/react';
 *
 * function ChatMessage({ message }) {
 *   if (message.metadata?.type === 'json_render_form') {
 *     const { spec, data, sessionId, formId } = message.metadata;
 *
 *     return (
 *       <Renderer
 *         spec={spec}
 *         data={data}
 *         registry={myRegistry}
 *         onSubmit={(values) => {
 *           // Send BACK to agent
 *           sendMessage({
 *             type: 'form_submit',
 *             formId,
 *             sessionId,
 *             values
 *           });
 *         }}
 *       />
 *     );
 *   }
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
// FORM DEFINITION
// ============================================================================

/**
 * Hybrid registration form - works in BOTH conversation AND visual UI
 *
 * Guardrails (validation, required fields) apply regardless of input method.
 */
export const hybridRegistrationForm = Form.create("hybrid-registration")
  .name("User Registration")
  .description("Create your account to get started")

  // Email - required
  .control(
    C.email("email")
      .required()
      .ask("What's your email address?")
      .example("user@example.com")
      // UI hints for visual rendering
      .placeholder("you@example.com")
      .helpText("We'll use this for login and notifications")
      .section("Account")
      .order(1),
  )

  // Username - required with strict validation
  .control(
    C.text("username")
      .required()
      .minLength(3)
      .maxLength(20)
      .pattern("^[a-z0-9_]+$")
      .ask("Choose a username")
      .example("john_doe")
      .placeholder("john_doe")
      .helpText("3-20 chars: lowercase, numbers, underscores")
      .section("Account")
      .order(2),
  )

  // Display name - optional
  .control(
    C.text("displayName")
      .label("Display Name")
      .ask("What name should we display? (optional)")
      .placeholder("John Doe")
      .helpText("How you'll appear to others")
      .section("Profile")
      .order(1),
  )

  // Age - required
  .control(
    C.number("age")
      .required()
      .min(13)
      .ask("How old are you?")
      .placeholder("25")
      .helpText("Must be 13 or older")
      .section("Profile")
      .order(2),
  )

  // Newsletter - optional
  .control(
    C.boolean("newsletter")
      .label("Subscribe to newsletter")
      .default(false)
      .helpText("Get updates about new features")
      .section("Preferences")
      .order(1),
  )

  // Hooks - called regardless of input method
  .onStart("hybrid_registration_started")
  .onFieldChange("hybrid_field_changed")
  .onSubmit("hybrid_registration_submitted")

  .build();

// ============================================================================
// HOOKS - Called for BOTH UI and conversational input
// ============================================================================

export const hybridRegistrationStartedWorker = {
  name: "hybrid_registration_started",
  validate: async () => true,
  execute: async (runtime: IAgentRuntime, options: any) => {
    const { session, form } = options;
    runtime.logger.info(
      `[HybridForm] Started: ${form.name} for entity ${session.entityId}`,
    );
    // Could emit event to frontend here
  },
};

export const hybridFieldChangedWorker = {
  name: "hybrid_field_changed",
  validate: async () => true,
  execute: async (runtime: IAgentRuntime, options: any) => {
    const { session, field, value, source } = options;
    runtime.logger.info(
      `[HybridForm] Field '${field}' updated to '${value}' via ${source}`,
    );
    // source = 'extraction' (chat) or 'manual' (UI)
  },
};

export const hybridRegistrationSubmittedWorker = {
  name: "hybrid_registration_submitted",
  validate: async () => true,
  execute: async (runtime: IAgentRuntime, options: any) => {
    const { submission } = options as { submission: FormSubmission };
    runtime.logger.info(
      `[HybridForm] Registration completed:`,
      submission.values,
    );

    // Create user in database
    await runtime.createMemory({
      entityId: submission.entityId,
      content: {
        text: `User registered: ${submission.values.username}`,
        type: "registration_complete",
      },
      roomId: runtime.agentId,
      metadata: submission.values,
    });
  },
};

// ============================================================================
// FRONTEND INTEGRATION EXAMPLE (PSEUDO-CODE)
// ============================================================================

/**
 * React Component for Rendering Form Messages
 *
 * ```tsx
 * import { Renderer } from '@json-render/react';
 * import { myComponentRegistry } from './registry';
 *
 * interface FormMessageMetadata {
 *   type: 'json_render_form';
 *   spec: JsonRenderSpec;
 *   data: Record<string, unknown>;
 *   formId: string;
 *   sessionId: string;
 * }
 *
 * export function ChatMessage({ message }: { message: any }) {
 *   const metadata = message.metadata as FormMessageMetadata | undefined;
 *
 *   // Check if this message contains a form
 *   if (metadata?.type === 'json_render_form') {
 *     return <FormRenderer metadata={metadata} />;
 *   }
 *
 *   // Regular text message
 *   return <div className="message-text">{message.text}</div>;
 * }
 *
 * function FormRenderer({ metadata }: { metadata: FormMessageMetadata }) {
 *   const { spec, data, formId, sessionId } = metadata;
 *   const [isSubmitting, setIsSubmitting] = useState(false);
 *
 *   const handleSubmit = async (values: Record<string, unknown>) => {
 *     setIsSubmitting(true);
 *
 *     try {
 *       // Send values BACK to agent
 *       // FORM_UI_SUBMIT action will receive this
 *       await sendMessage({
 *         type: 'form_submit',
 *         formId,
 *         sessionId,
 *         values,
 *       });
 *     } finally {
 *       setIsSubmitting(false);
 *     }
 *   };
 *
 *   return (
 *     <div className="form-message">
 *       <Renderer
 *         spec={spec}
 *         data={data}
 *         registry={myComponentRegistry}
 *         onSubmit={handleSubmit}
 *         disabled={isSubmitting}
 *       />
 *     </div>
 *   );
 * }
 *
 * // Usage in your chat app:
 * function ChatApp() {
 *   const [messages, setMessages] = useState<any[]>([]);
 *
 *   useEffect(() => {
 *     // Listen for agent messages
 *     onAgentMessage((msg) => {
 *       setMessages((prev) => [...prev, msg]);
 *     });
 *   }, []);
 *
 *   return (
 *     <div className="chat">
 *       {messages.map((msg, i) => (
 *         <ChatMessage key={i} message={msg} />
 *       ))}
 *     </div>
 *   );
 * }
 * ```
 */

// ============================================================================
// PLUGIN
// ============================================================================

export const hybridFormPlugin: Plugin = {
  name: "example-hybrid-form",
  description: "Demonstrates bidirectional json-render + conversational forms",
  dependencies: ["form"],

  init: async (runtime: IAgentRuntime) => {
    const formService = runtime.getService("FORM") as FormService;
    if (!formService) {
      runtime.logger.error("[HybridForm] Form service not found");
      return;
    }

    // Register the form
    formService.registerForm(hybridRegistrationForm);

    // Register hook workers
    runtime.registerTaskWorker(hybridRegistrationStartedWorker);
    runtime.registerTaskWorker(hybridFieldChangedWorker);
    runtime.registerTaskWorker(hybridRegistrationSubmittedWorker);

    runtime.logger.info("[HybridForm] Plugin initialized");
    runtime.logger.info(
      "[HybridForm] Try saying: 'show form' or 'start registration'",
    );
  },

  actions: [
    // Override SHOW_FORM_UI to use our specific form
    {
      name: "START_HYBRID_REGISTRATION",
      similes: ["REGISTER", "SIGN_UP", "CREATE_ACCOUNT"],
      description: "Start hybrid registration (conversational or UI)",

      validate: async (runtime, message) => {
        const text = message.content?.text?.toLowerCase() || "";
        return (
          text.includes("register") ||
          text.includes("sign up") ||
          text.includes("create account")
        );
      },

      handler: async (runtime, message, state, options, callback) => {
        const formService = runtime.getService("FORM") as FormService;
        const entityId = message.entityId;
        const roomId = message.roomId;

        if (!entityId || !roomId) {
          await callback?.({
            text: "I couldn't identify your session. Please try again.",
          });
          return { success: false };
        }

        try {
          // Check for existing session
          const existing = await formService.getActiveSession(
            entityId as any,
            roomId as any,
          );
          if (existing) {
            const form = formService.getForm(existing.formId);
            await callback?.({
              text: `You already have a "${form?.name || "form"}" in progress. Say "show form" to see it or "cancel" to start over.`,
            });
            return { success: false };
          }

          // Start new session
          const session = await formService.startSession(
            "hybrid-registration",
            entityId as any,
            roomId as any,
          );

          // Generate spec for immediate UI display
          const spec = toJsonRenderSpec(hybridRegistrationForm, {
            catalog: "@json-render/react",
            session,
            layout: "card",
            includeSubmit: true,
            submitLabel: "Create Account",
          });

          const data = sessionToJsonRenderData(session, hybridRegistrationForm);

          await callback?.({
            text: "I'll help you create an account! You can fill out the form below, or just tell me your information in the chat.",
            metadata: {
              type: "json_render_form",
              spec,
              data,
              formId: hybridRegistrationForm.id,
              sessionId: session.id,
              instructions: {
                submitAction: "FORM_UI_SUBMIT",
                submitType: "form_submit",
              },
            },
          });

          return { success: true };
        } catch (error) {
          runtime.logger.error("[HybridForm] Error:", error);
          await callback?.({
            text: "Sorry, something went wrong. Please try again.",
          });
          return { success: false };
        }
      },

      examples: [
        [
          {
            name: "{{user1}}",
            content: { text: "I want to register" },
          },
          {
            name: "{{agentName}}",
            content: {
              text: "I'll help you create an account! You can fill out the form below, or just tell me your information in the chat.",
              metadata: { type: "json_render_form" },
            },
          },
        ],
      ],
    },
  ],
};

export default hybridFormPlugin;
