import { Scenes } from "telegraf";
import { KakebotContext, IncomeWizardState } from "../../types/telegraf-context.types";
import { getMessageText, normalizeUserText, MAX_INCOME_REASON_LENGTH } from "../../helpers/wizard";
import { parseArgentineAmount } from "../../shared/helpers/parse-amount";
import { escapeHtml, formatIncomeAmount, buildBackdatedTimestamp } from "../../helpers/format";
import { log } from "../../helpers/logger";
import {
  buildIncomeConfirmKeyboard,
  buildIncomeConfirmText,
  buildIncomeCurrencyKeyboard,
} from "../keyboards/income";
import { saveIncome } from "../../services/income.service";
import { getWriteActor } from "../../services/write-actor.service";
import { IncomeCurrency } from "../../shared/types/income.types";
import { editOrReply, replyOrEdit } from "../../helpers/telegram";

export const INCOME_SCENE_ID = "income-wizard";

const CANCEL_REGEX = /^\s*(salir|cancelar|terminar|stop)\s*$/i;

const REASON_STEP = 3;

const CURRENCY_PROMPT = "<b>¿En qué moneda percibiste el ingreso?</b>";

const REASON_PROMPT = "<b>Ingresá el motivo (30 caracteres max)</b>\n<i>Escribí cancelar o salir para anular.</i>";


/**
 * Step 0: prompts for the income amount. Runs on scene entry.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function stepInit(ctx: KakebotContext): Promise<void> {
  await ctx.reply(
    "<b>Ingresá el monto percibido</b>\n<i>Escribí cancelar o salir para anular.</i>",
    { parse_mode: "HTML" },
  );
  ctx.wizard.next();
}

/**
 * Step 1: validates the amount and shows the currency keyboard.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function stepHandleAmount(ctx: KakebotContext): Promise<void> {
  const messageText = getMessageText(ctx);
  const amount = messageText ? parseArgentineAmount(messageText) : null;

  const isValidAmount = amount !== null && amount > 0;
  if (!isValidAmount) {
    await ctx.reply(
      "No entendí el monto. Ingresá solo el número:\nEj: 5000 o 14.819,50",
    );
    return;
  }

  const state = ctx.wizard.state as IncomeWizardState;
  state.amount = amount;

  await ctx.reply(CURRENCY_PROMPT, {
    parse_mode: "HTML",
    ...buildIncomeCurrencyKeyboard(),
  });
  ctx.wizard.next();
}

/**
 * Step 2: cursor guard — fires when user sends text while the currency keyboard is showing.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function stepGuardCurrency(ctx: KakebotContext): Promise<void> {
  await ctx.reply("Elegí una opción del teclado, o escribí \"cancelar\" para anular.");
  await ctx.reply(CURRENCY_PROMPT, {
    parse_mode: "HTML",
    ...buildIncomeCurrencyKeyboard(),
  });
}

/**
 * Step 3: validates the reason and shows the confirmation keyboard.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function stepHandleReason(ctx: KakebotContext): Promise<void> {
  const state = ctx.wizard.state as IncomeWizardState;
  const raw = getMessageText(ctx);

  const isReasonEmpty = !raw || raw.length === 0;
  if (isReasonEmpty) {
    await ctx.reply("El motivo no puede estar vacío.");
    return;
  }

  const reason = normalizeUserText(raw);
  const isReasonTooLong = reason.length > MAX_INCOME_REASON_LENGTH;
  if (isReasonTooLong) {
    await ctx.reply(
      `El motivo no puede superar los ${MAX_INCOME_REASON_LENGTH} caracteres. Ingresalo de nuevo.`,
    );
    return;
  }

  state.reason = reason;

  const amount = state.amount ?? 0;
  await ctx.reply(
    buildIncomeConfirmText(amount, reason, state.currency ?? "ars"),
    buildIncomeConfirmKeyboard(),
  );
  ctx.wizard.next();
}

/**
 * Step 4: cursor guard — fires when user sends text while the confirm keyboard is showing.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function stepGuardConfirm(ctx: KakebotContext): Promise<void> {
  const state = ctx.wizard.state as IncomeWizardState;
  await ctx.reply("Usá los botones para confirmar o cancelar.");
  await ctx.reply(
    buildIncomeConfirmText(state.amount ?? 0, state.reason ?? "", state.currency ?? "ars"),
    buildIncomeConfirmKeyboard(),
  );
}

/**
 * Stores the selected currency and prompts for the reason.
 * Callback: inc_currency:(ars|usd)
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function handleCurrencySelected(ctx: KakebotContext): Promise<void> {
  await ctx.answerCbQuery();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const currency = ((ctx as any).match as string[])[1] as IncomeCurrency;
  const state = ctx.wizard.state as IncomeWizardState;
  state.currency = currency;

  await replyOrEdit(ctx, `Moneda: ${currency === "usd" ? "Dólares" : "Pesos"}`);
  await ctx.reply(REASON_PROMPT, { parse_mode: "HTML" });
  ctx.wizard.selectStep(REASON_STEP);
}

/**
 * Confirms and saves the income, backdating it when a reportMonth is present.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function handleConfirm(ctx: KakebotContext): Promise<void> {
  await ctx.answerCbQuery();
  const state = ctx.wizard.state as IncomeWizardState;
  const telegramUserId = ctx.from?.id.toString() ?? "";

  const hasRequiredData = state.amount && state.reason && state.currency;
  if (!hasRequiredData) {
    await replyOrEdit(ctx, "Error: datos de sesión incompletos.");
    await ctx.scene.leave();
    return;
  }

  const amount = state.amount as number;
  const reason = state.reason as string;
  const currency = state.currency as IncomeCurrency;
  const incomeDate = state.reportMonth ? buildBackdatedTimestamp(state.reportMonth) : undefined;

  try {
    const actor = await getWriteActor(ctx);
    await saveIncome({ telegramUserId, ...actor, amount, currency, reason, date: incomeDate });
    await editOrReply(
      ctx,
      `✅ <b>Ingreso registrado</b>: ${escapeHtml(reason)}  ${formatIncomeAmount(amount, currency)}`,
      { parse_mode: "HTML" },
    );
    await ctx.scene.leave();
  } catch (error) {
    log.error("Error saving income", error, { module: "income.scene", userId: telegramUserId });
    await ctx.reply("Error al guardar el ingreso. Intentá de nuevo.");
  }
}

/**
 * Cancels the income flow from the confirmation keyboard.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function handleCancel(ctx: KakebotContext): Promise<void> {
  await ctx.answerCbQuery();
  await replyOrEdit(ctx, "Ingreso anulado.");
  await ctx.scene.leave();
}

/**
 * Re-presents the prompt for the current wizard step when an unexpected file is received.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function repromptCurrentStep(ctx: KakebotContext): Promise<void> {
  const state = ctx.wizard.state as IncomeWizardState;
  await ctx.reply("No esperaba un archivo aquí.");
  switch (ctx.wizard.cursor) {
  case 1:
    await ctx.reply(
      "<b>Ingresá el monto percibido</b>\n<i>Escribí cancelar o salir para anular.</i>",
      { parse_mode: "HTML" },
    );
    break;
  case 2:
    await ctx.reply(CURRENCY_PROMPT, {
      parse_mode: "HTML",
      ...buildIncomeCurrencyKeyboard(),
    });
    break;
  case REASON_STEP:
    await ctx.reply(REASON_PROMPT, { parse_mode: "HTML" });
    break;
  case 4:
    await ctx.reply(
      buildIncomeConfirmText(state.amount ?? 0, state.reason ?? "", state.currency ?? "ars"),
      buildIncomeConfirmKeyboard(),
    );
    break;
  default:
    break;
  }
}

/**
 * Cancels the income flow when the user types a cancel word at any step.
 *
 * @param {KakebotContext} ctx - Telegraf context
 */
async function handleCancelWord(ctx: KakebotContext): Promise<void> {
  await ctx.reply("Operación cancelada.");
  await ctx.scene.leave();
}

export const incomeScene = new Scenes.WizardScene<KakebotContext>(
  INCOME_SCENE_ID,
  stepInit, // 0
  stepHandleAmount, // 1
  stepGuardCurrency, // 2
  stepHandleReason, // 3 = REASON_STEP
  stepGuardConfirm, // 4
);

incomeScene.hears(CANCEL_REGEX, handleCancelWord);
incomeScene.action(/^inc_currency:(ars|usd)$/, handleCurrencySelected);
incomeScene.action("inc_confirm", handleConfirm);
incomeScene.action("inc_cancel", handleCancel);
incomeScene.on("photo", repromptCurrentStep);
incomeScene.on("document", repromptCurrentStep);
