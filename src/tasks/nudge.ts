/**
 * @module tasks/nudge
 * @description Background task for nudging stale form sessions
 *
 * ## Purpose
 *
 * Users start forms and forget about them. The nudge system sends
 * gentle reminders:
 *
 * 1. **Stale Sessions**: "You have an unfinished registration form..."
 * 2. **Expiring Sessions**: "Your form will expire in 24 hours..."
 * 3. **Expired Sessions**: Mark as expired, trigger onExpire hook
 *
 * ## Architecture
 *
 * The nudge system has two components:
 *
 * ### 1. Task Worker (formNudgeWorker)
 *
 * A background task that periodically checks for stale sessions.
 *
 * **Limitation**: The current ElizaOS component system doesn't support
 * efficient cross-entity queries. The worker needs to know which entities
 * to check.
 *
 * ### 2. Per-Entity Processing (processEntityNudges)
 *
 * Called with a specific entity ID to process that user's sessions.
 * This can be triggered:
 * - After any form interaction (opportunistic)
 * - By a scheduled job with known entity IDs
 * - By admin action
 *
 * ## Nudge Rules
 *
 * 1. Only nudge stashed sessions (not active ones)
 * 2. Wait configurable hours before first nudge (default: 48)
 * 3. Maximum nudges per session (default: 3)
 * 4. At least 24 hours between nudges
 *
 * ## Expiration Warnings
 *
 * Before a session expires, we warn the user:
 * - 24 hours before expiration
 * - Only warn once per session (expirationWarned flag)
 *
 * ## Sending Messages
 *
 * The nudge system uses `runtime.sendMessageToRoom` if available.
 * Not all runtimes support this - it's a best-effort feature.
 *
 * ## Future Improvements
 *
 * 1. Database-level query for stale sessions
 * 2. Integration with notification system
 * 3. User preferences for nudge frequency
 */

import type { IAgentRuntime, TaskWorker } from '@elizaos/core';
import { logger } from '@elizaos/core';
import { FormService } from '../service.ts';
import { shouldNudge, isExpiringSoon, formatTimeRemaining } from '../ttl.ts';

/**
 * Nudge Task Worker
 *
 * Periodically checks for stale form sessions and:
 * 1. Sends nudge messages for inactive sessions
 * 2. Sends expiration warnings for sessions about to expire
 * 3. Cleans up expired sessions
 *
 * WHY a task worker:
 * - Runs independently of user interaction
 * - Can be scheduled to run periodically
 * - Handles multiple entities efficiently
 */
export const formNudgeWorker: TaskWorker = {
  name: 'form_nudge_check',

  /**
   * Validate: Always run.
   *
   * WHY always true: Background task, not triggered by user.
   */
  validate: async (_runtime, _message, _state) => {
    return true;
  },

  /**
   * Execute: Check for stale sessions.
   *
   * LIMITATION: Can't efficiently query across all entities.
   * This is noted for future improvement.
   *
   * Current implementation just logs that a cycle completed.
   * Actual nudging happens via processEntityNudges() when
   * we have entity context.
   */
  execute: async (runtime: IAgentRuntime, _options, _task) => {
    try {
      const formService = runtime.getService('FORM') as FormService;
      if (!formService) {
        logger.debug('[FormNudge] Form service not available');
        return;
      }

      // Note: In a real implementation, we would need a way to iterate over all
      // active sessions across all entities. The current storage model doesn't
      // support this efficiently. For now, this task will only work if we have
      // a list of known entity IDs or if we extend the storage to support
      // cross-entity queries.

      // This is a limitation noted in storage.ts - in production, this would
      // need a database-level query for sessions.

      logger.debug('[FormNudge] Nudge check cycle completed');
    } catch (error) {
      logger.error('[FormNudge] Error during nudge check:', String(error));
    }
  },
};

/**
 * Process nudges and expirations for a specific entity.
 *
 * This function can be called when we have an entity context.
 * For example, it could be triggered after any form interaction.
 *
 * WHY separate function:
 * - Can be called opportunistically
 * - Avoids cross-entity query limitation
 * - Easy to test with specific entity
 *
 * @param runtime - Agent runtime for service access
 * @param entityId - The entity to process
 */
export async function processEntityNudges(
  runtime: IAgentRuntime,
  entityId: string
): Promise<void> {
  const formService = runtime.getService('FORM') as FormService;
  if (!formService) return;

  // Get all sessions for this entity (active and stashed)
  const activeSessions = await formService.getAllActiveSessions(entityId as any);
  const stashedSessions = await formService.getStashedSessions(entityId as any);
  const allSessions = [...activeSessions, ...stashedSessions];

  const now = Date.now();
  // Warn 24 hours before expiration
  const expirationWarningMs = 24 * 60 * 60 * 1000;

  for (const session of allSessions) {
    const form = formService.getForm(session.formId);

    // === Check for Expiration ===
    if (session.expiresAt < now) {
      // Mark as expired
      session.status = 'expired';
      await formService.saveSession(session);

      // Execute onExpire hook if defined
      // WHY hook: Let consuming plugins handle cleanup
      if (form?.hooks?.onExpire) {
        const worker = runtime.getTaskWorker(form.hooks.onExpire);
        if (worker) {
          try {
            await worker.execute(runtime, { session, form }, {} as any);
          } catch (error) {
            logger.error('[FormNudge] onExpire hook failed:', String(error));
          }
        }
      }

      logger.debug(`[FormNudge] Session ${session.id} expired`);
      continue;
    }

    // === Check for Expiration Warning ===
    // Send warning 24 hours before expiration (only once)
    if (isExpiringSoon(session, expirationWarningMs) && !session.expirationWarned) {
      await sendExpirationWarning(runtime, session, form);
      session.expirationWarned = true;
      await formService.saveSession(session);
      continue;
    }

    // === Check for Nudge ===
    // Only nudge stashed sessions (user explicitly saved for later)
    // Don't nudge active sessions (user might be mid-conversation)
    if (session.status === 'stashed' && shouldNudge(session, form)) {
      await sendNudge(runtime, session, form);
      session.nudgeCount = (session.nudgeCount || 0) + 1;
      session.lastNudgeAt = now;
      await formService.saveSession(session);
    }
  }
}

/**
 * Send a nudge message for a stale session.
 *
 * @param runtime - Agent runtime
 * @param session - The session to nudge
 * @param form - The form definition
 */
async function sendNudge(
  runtime: IAgentRuntime,
  session: { roomId: string; formId: string },
  form?: { name?: string; nudge?: { message?: string } }
): Promise<void> {
  // Use custom message if configured, otherwise default
  const message =
    form?.nudge?.message ||
    `You have an unfinished "${form?.name || 'form'}". Would you like to continue?`;

  try {
    // Note: sendMessageToRoom may not be available on all runtimes
    // This is a best-effort attempt
    // WHY type cast: Runtime might not have sendMessageToRoom
    if (typeof (runtime as any).sendMessageToRoom === 'function') {
      await (runtime as any).sendMessageToRoom(session.roomId, {
        text: message,
      });
      logger.debug(`[FormNudge] Sent nudge for session in room ${session.roomId}`);
    }
  } catch (error) {
    logger.error('[FormNudge] Failed to send nudge:', String(error));
  }
}

/**
 * Send an expiration warning for a session about to expire.
 *
 * @param runtime - Agent runtime
 * @param session - The session about to expire
 * @param form - The form definition
 */
async function sendExpirationWarning(
  runtime: IAgentRuntime,
  session: { roomId: string; formId: string; expiresAt: number },
  form?: { name?: string }
): Promise<void> {
  const remaining = formatTimeRemaining(session as any);
  const message = `Your "${form?.name || 'form'}" form will expire in ${remaining}. Say "resume" to keep working on it.`;

  try {
    if (typeof (runtime as any).sendMessageToRoom === 'function') {
      await (runtime as any).sendMessageToRoom(session.roomId, {
        text: message,
      });
      logger.debug(`[FormNudge] Sent expiration warning for session in room ${session.roomId}`);
    }
  } catch (error) {
    logger.error('[FormNudge] Failed to send expiration warning:', String(error));
  }
}

export default formNudgeWorker;
