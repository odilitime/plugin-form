/**
 * @module json-render-actions
 * @description Actions for handling json-render form submissions
 *
 * This module provides actions that bridge the gap between visual form UIs
 * (rendered via json-render) and the conversational form system.
 *
 * ## How It Works
 *
 * 1. Agent generates json-render spec via `form.toJsonRenderSpec()`
 * 2. Spec is sent to frontend (via metadata in callback)
 * 3. Frontend renders form using json-render's Renderer
 * 4. User fills form and submits
 * 5. Frontend sends values back as message: `{ type: 'form_submit', values: {...} }`
 * 6. This action receives the values and feeds them into the form session
 * 7. Agent validates, extracts any remaining fields, and continues conversation
 *
 * ## Frontend Integration
 *
 * ```typescript
 * // Frontend (React)
 * import { Renderer } from '@json-render/react';
 *
 * function FormPage({ spec, sessionId, entityId, roomId }) {
 *   const handleSubmit = async (values) => {
 *     // Send back to agent
 *     await sendMessage({
 *       type: 'form_submit',
 *       formId: spec.meta?.formId,
 *       sessionId,
 *       values
 *     });
 *   };
 *
 *   return (
 *     <Renderer
 *       spec={spec}
 *       registry={registry}
 *       onSubmit={handleSubmit}
 *     />
 *   );
 * }
 * ```
 */

import type { IAgentRuntime, Memory, State, Action } from "@elizaos/core";
import type { FormService } from "../service.ts";
import type { FormSession, FormControl, FieldState } from "../types.ts";
import { validateField } from "../validation.ts";

/**
 * Extract form values from a UI submission message
 */
function extractUIFormValues(content: unknown): Record<string, unknown> | null {
  if (typeof content !== "object" || content === null) return null;

  const c = content as Record<string, unknown>;

  // Check for explicit form submission type
  if (c.type === "form_submit" && c.values) {
    return c.values as Record<string, unknown>;
  }

  // Check for values in metadata
  if (c.metadata && typeof c.metadata === "object") {
    const metadata = c.metadata as Record<string, unknown>;
    if (metadata.formValues) {
      return metadata.formValues as Record<string, unknown>;
    }
  }

  return null;
}

/**
 * Extract form submission intent from message
 */
function isUIFormSubmission(content: unknown): boolean {
  if (typeof content !== "object" || content === null) return false;
  const c = content as Record<string, unknown>;

  return (
    c.type === "form_submit" ||
    c.type === "FORM_SUBMIT" ||
    (c.text &&
      typeof c.text === "string" &&
      c.text.includes("[FORM_SUBMISSION]"))
  );
}

/**
 * Update form session with values from UI submission
 */
async function updateSessionFromUI(
  runtime: IAgentRuntime,
  session: FormSession,
  values: Record<string, unknown>,
  formService: FormService,
): Promise<{ success: boolean; errors: string[]; updated: string[] }> {
  const form = formService.getForm(session.formId);
  if (!form) {
    return { success: false, errors: ["Form not found"], updated: [] };
  }

  const errors: string[] = [];
  const updated: string[] = [];

  // Process each field
  for (const [key, value] of Object.entries(values)) {
    const control = form.controls.find((c) => c.key === key);
    if (!control) {
      errors.push(`Unknown field: ${key}`);
      continue;
    }

    // Validate the value
    const validation = validateField(value, control, runtime);

    if (!validation.valid) {
      errors.push(`${control.label}: ${validation.error}`);
      continue;
    }

    // Update session field
    const fieldState: FieldState = session.fields[key] || {
      status: "empty",
    };

    fieldState.value = validation.value;
    fieldState.status = "filled";
    fieldState.confidence = 1.0; // UI submissions are high confidence
    fieldState.source = "manual";
    fieldState.updatedAt = Date.now();

    session.fields[key] = fieldState;
    updated.push(key);

    // Track history for undo
    session.history.push({
      field: key,
      oldValue: undefined,
      newValue: value,
      timestamp: Date.now(),
    });

    // Trim history
    const maxHistory = form.ux?.maxUndoSteps || 5;
    if (session.history.length > maxHistory) {
      session.history = session.history.slice(-maxHistory);
    }
  }

  // Update session status
  const requiredFields = form.controls.filter((c) => c.required);
  const filledRequired = requiredFields.filter(
    (c) => session.fields[c.key]?.status === "filled",
  );

  if (filledRequired.length === requiredFields.length) {
    session.status = "ready";
  }

  session.updatedAt = Date.now();

  // Save session
  await formService.saveSession(session);

  return {
    success: errors.length === 0,
    errors,
    updated,
  };
}

/**
 * Action: FORM_UI_SUBMIT
 *
 * Handles form submissions from json-render UI components.
 * This bridges visual form submission back into the conversational
 * form system.
 */
export const formUISubmitAction: Action = {
  name: "FORM_UI_SUBMIT",
  similes: ["UI_FORM_SUBMIT", "FORM_SUBMISSION", "SUBMIT_FORM_DATA"],
  description:
    "Process form submission from json-render UI. Handles values submitted via visual form interface.",

  validate: async (runtime: IAgentRuntime, message: Memory, state?: State) => {
    // Check if this is a UI form submission
    if (isUIFormSubmission(message.content)) {
      return true;
    }

    // Also check for explicit action trigger
    const text = message.content?.text || "";
    return (
      text.includes("[FORM_SUBMISSION]") || text.startsWith("FORM_SUBMIT:")
    );
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state?: State,
    options?: Record<string, unknown>,
    callback?: (response: any) => Promise<void>,
  ) => {
    const formService = runtime.getService("FORM") as FormService;
    if (!formService) {
      await callback?.({
        text: "Form service is not available. Please try again later.",
      });
      return { success: false };
    }

    // Extract values from message
    const values = extractUIFormValues(message.content);
    if (!values) {
      await callback?.({
        text: "No form values received. Please try submitting again.",
      });
      return { success: false };
    }

    // Get active session
    const entityId = message.entityId;
    const roomId = message.roomId;

    if (!entityId || !roomId) {
      await callback?.({
        text: "Unable to identify your session. Please start the form again.",
      });
      return { success: false };
    }

    const session = await formService.getActiveSession(
      entityId as any,
      roomId as any,
    );
    if (!session) {
      await callback?.({
        text: "I don't see an active form session. Let me start one for you.",
      });
      return { success: false, needsSession: true };
    }

    // Update session with submitted values
    const result = await updateSessionFromUI(
      runtime,
      session,
      values,
      formService,
    );

    if (!result.success) {
      // Some fields failed validation
      const errorText = result.errors.join("\n- ");
      await callback?.({
        text: `I received your form submission, but there were some issues:\n- ${errorText}\n\nCould you correct these and try again?`,
        metadata: {
          type: "form_validation_errors",
          errors: result.errors,
          updatedFields: result.updated,
        },
      });
      return { success: false, errors: result.errors };
    }

    // Check if form is now complete
    if (session.status === "ready") {
      await callback?.({
        text: "Great! I've received all your information. The form is complete and ready to submit. Just say 'submit' or 'done' to finalize.",
        metadata: {
          type: "form_ready",
          updatedFields: result.updated,
          canSubmit: true,
        },
      });
    } else {
      // Still missing some fields
      const form = formService.getForm(session.formId);
      const missingFields = form?.controls.filter(
        (c) => c.required && session.fields[c.key]?.status !== "filled",
      );

      const missingText = missingFields?.map((f) => f.label).join(", ");

      await callback?.({
        text: `Thanks! I've saved ${result.updated.length} field(s). I still need: ${missingText}. You can provide these in the form or just tell me.`,
        metadata: {
          type: "form_partial",
          updatedFields: result.updated,
          missingFields: missingFields?.map((f) => f.key),
        },
      });
    }

    return { success: true, updated: result.updated };
  },

  examples: [
    [
      {
        name: "{{user1}}",
        content: {
          type: "form_submit",
          formId: "registration",
          values: {
            email: "user@example.com",
            username: "john_doe",
          },
        },
      },
      {
        name: "{{agentName}}",
        content: {
          text: "Thanks! I've saved your email and username. I still need: Age. You can provide these in the form or just tell me.",
        },
      },
    ],
    [
      {
        name: "{{user1}}",
        content: {
          type: "form_submit",
          formId: "registration",
          values: {
            email: "user@example.com",
            username: "john_doe",
            age: 25,
          },
        },
      },
      {
        name: "{{agentName}}",
        content: {
          text: "Great! I've received all your information. The form is complete and ready to submit. Just say 'submit' or 'done' to finalize.",
        },
      },
    ],
  ],
};

/**
 * Action: SHOW_FORM_UI
 *
 * Generates and sends a json-render spec for the current form.
 * Frontend can render this spec to show a visual form.
 */
export const showFormUIAction: Action = {
  name: "SHOW_FORM_UI",
  similes: ["SHOW_UI", "OPEN_FORM", "DISPLAY_FORM", "FORM_INTERFACE"],
  description:
    "Generate and display a json-render spec for the active form. Creates a visual form interface.",

  validate: async (runtime: IAgentRuntime, message: Memory, state?: State) => {
    const text = message.content?.text?.toLowerCase() || "";
    return (
      text.includes("show form") ||
      text.includes("open form") ||
      text.includes("form interface") ||
      text.includes("ui") ||
      text.includes("visual form")
    );
  },

  handler: async (
    runtime: IAgentRuntime,
    message: Memory,
    state?: State,
    options?: Record<string, unknown>,
    callback?: (response: any) => Promise<void>,
  ) => {
    const formService = runtime.getService("FORM") as FormService;
    if (!formService) {
      await callback?.({
        text: "Form service is not available.",
      });
      return { success: false };
    }

    const entityId = message.entityId;
    const roomId = message.roomId;

    if (!entityId || !roomId) {
      await callback?.({
        text: "Unable to identify your session.",
      });
      return { success: false };
    }

    // Get or create session
    let session = await formService.getActiveSession(
      entityId as any,
      roomId as any,
    );

    // If no session, check if a form ID was specified
    const text = message.content?.text || "";
    const formIdMatch = text.match(/form[:\s]+(\w+)/i);
    const specifiedFormId = formIdMatch?.[1];

    if (!session && specifiedFormId) {
      // Start new session with specified form
      try {
        session = await formService.startSession(
          specifiedFormId,
          entityId as any,
          roomId as any,
        );
      } catch (error) {
        await callback?.({
          text: `I couldn't find a form called "${specifiedFormId}". Available forms: ${formService.getAvailableForms().join(", ")}`,
        });
        return { success: false };
      }
    }

    if (!session) {
      await callback?.({
        text: "You don't have an active form. Would you like to start one? Say 'start registration' or similar.",
      });
      return { success: false };
    }

    // Get form definition
    const form = formService.getForm(session.formId);
    if (!form) {
      await callback?.({
        text: "Form definition not found. Please start over.",
      });
      return { success: false };
    }

    // Generate json-render spec
    const { toJsonRenderSpec, sessionToJsonRenderData } =
      await import("../json-render.ts");

    const spec = toJsonRenderSpec(form, {
      catalog: "@json-render/react",
      session,
      layout: "card",
      includeSubmit: true,
      submitLabel: "Submit",
    });

    const data = sessionToJsonRenderData(session, form);

    // Send spec to frontend
    await callback?.({
      text: "I've generated a form for you. You can fill it out below:",
      metadata: {
        type: "json_render_form",
        spec,
        data,
        formId: form.id,
        sessionId: session.id,
        instructions: {
          submitAction: "FORM_UI_SUBMIT",
          submitType: "form_submit",
        },
      },
    });

    return {
      success: true,
      spec,
      data,
      sessionId: session.id,
    };
  },

  examples: [
    [
      {
        name: "{{user1}}",
        content: { text: "Show me the form" },
      },
      {
        name: "{{agentName}}",
        content: {
          text: "I've generated a form for you. You can fill it out below:",
          metadata: {
            type: "json_render_form",
            // ... spec included here
          },
        },
      },
    ],
    [
      {
        name: "{{user1}}",
        content: { text: "Open the registration form" },
      },
      {
        name: "{{agentName}}",
        content: {
          text: "I've generated a registration form for you:",
          metadata: {
            type: "json_render_form",
            // ... spec included here
          },
        },
      },
    ],
  ],
};

/**
 * Export all json-render actions
 */
export const jsonRenderActions = [formUISubmitAction, showFormUIAction];
