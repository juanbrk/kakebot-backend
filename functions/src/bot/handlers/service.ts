import { Telegraf, Context, Markup } from "telegraf";
import { KakebotContext, ServiceWizardState } from "../../types/telegraf-context.types";
import { ServiceInstallment, ServicePaymentMethod } from "../../shared/types/service.types";
import {
  ShowInstallmentDetailParams,
  RenderInstallmentsListParams,
  FetchAndRenderInstallmentsListParams,
} from "../../types/handlers.types";
import {
  getServicesByUser,
  getServiceById,
  getInstallment,
  getInstallmentById,
  getInstallmentsByService,
  deleteService,
  markInstallmentAsPaid,
  getUpcomingUnpaidInstallments,
  updateServicePaymentMethod,
} from "../../services/service.service";
import { SERVICE_SCENE_ID } from "../scenes/service.scene";
import {
  buildServicesSubmenuKeyboard,
  buildServicesEmptyStateKeyboard,
  buildServiceListKeyboard,
  buildServiceActionKeyboard,
  buildServiceEditKeyboard,
  buildDeleteConfirmKeyboard,
  buildInstallmentDetailText,
  buildInstallmentDetailKeyboard,
  buildInstallmentHistoryBackCallback,
  buildInstallmentListKeyboard,
  buildPaymentMethodKeyboard,
  PAYMENT_METHOD_LABELS,
  INSTALLMENTS_PER_PAGE,
} from "../keyboards/service";
import { buildNameListText, escapeHtml, MONTH_NAMES } from "../../helpers/format";
import { formatARS } from "../../shared/helpers/currency";
import { editOrReply, replyOrEdit } from "../../helpers/telegram";
import { downloadFromUrl } from "../../services/storage.service";
import { buildBreadcrumb } from "../../helpers/breadcrumb";
import { getAvailableYears, getItemsForYearDesc, hasMultipleYears } from "../../helpers/period";
import { buildYearSelectorKeyboard } from "../keyboards/period";

/**
 * Renders the service action view (detail + action keyboard) for a given service.
 * Fetches service and current-month installment, then edits/replies with the result.
 *
 * @param {Context} ctx - Telegraf context
 * @param {string} serviceId - Service document ID
 * @param {boolean} isWriteConfirmation - True when this render confirms a write that
 *   just happened (e.g. marking an installment as paid); uses `editOrReply` so a failed
 *   edit falls back to a new message instead of leaving the confirmation unseen.
 */
async function showServiceActionView(
  ctx: Context,
  serviceId: string,
  isWriteConfirmation = false,
): Promise<void> {
  const now = new Date();
  const monthStr = String(now.getMonth() + 1).padStart(2, "0");
  const dueMonth = `${now.getFullYear()}-${monthStr}`;

  const [service, installment] = await Promise.all([
    getServiceById(serviceId),
    getInstallment(serviceId, dueMonth),
  ]);

  if (!service) {
    await replyOrEdit(ctx, "Servicio no encontrado.");
    return;
  }

  let title = `<b>${escapeHtml(service.name)}</b>`;
  if (installment) {
    const dueDate = installment.dueDate.toDate();
    const day = String(dueDate.getDate()).padStart(2, "0");
    const mo = String(dueDate.getMonth() + 1).padStart(2, "0");
    const dueSuffix = installment.isPaid
      ? "(Pagado) ✅"
      : `(vence ${day}/${mo})`;
    title = `<b>${escapeHtml(service.name)}</b> ${formatARS(installment.amount)} ${dueSuffix}`;
  }
  if (service.paymentMethod) {
    title += `\n<b>Método de pago</b>: ${PAYMENT_METHOD_LABELS[service.paymentMethod]}`;
  }

  const breadcrumb = buildBreadcrumb(["Servicios", service.name]);
  const hasInstallment = installment !== null;
  const isPaid = installment?.isPaid ?? false;
  const keyboard = buildServiceActionKeyboard(
    serviceId,
    hasInstallment,
    isPaid,
  );

  const render = isWriteConfirmation ? editOrReply : replyOrEdit;
  await render(ctx, breadcrumb + title, {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: keyboard.reply_markup as any,
  });
}

export function registerServiceHandler(bot: Telegraf<KakebotContext>): void {
  bot.command("servicios", openServicesMenu);
  bot.action("menu_servicios", openServicesMenu);

  bot.action("svc_add", handleAddService);
  bot.action("svc_installment", handleRegisterInstallment);
  bot.action("svc_view", handleViewServices);
  bot.action("svc_upcoming", handleShowUpcoming);
  bot.action("svc_back", handleBackToMenu);

  bot.action(/^svc_pick:(.+)$/, handlePickServiceForInstallment);
  bot.action(/^svc_view_pick:(.+)$/, handlePickServiceForAction);

  bot.action(/^svc_edit:(.+)$/, handleEditService);
  bot.action(/^svc_reg:(.+)$/, handleRegFromEdit);
  bot.action(/^svc_edit_cuota:(.+)$/, handleEditInstallment);
  bot.action(/^svc_edit_name:(.+)$/, handleEditServiceName);
  bot.action(/^svc_delete:(.+)$/, handleDeleteService);
  bot.action(/^svc_delete_yes:(.+)$/, handleConfirmDelete);

  bot.action(/^svc_pay:(.+)$/, handleMarkAsPaid);
  bot.action(/^svc_pay_from:(.+)$/, handleMarkAsPaidFromService);

  bot.action(/^svc_attach:(.+)$/, handleAttachReceipt);
  bot.action("svc_skip_receipt", handleSkipReceipt);

  bot.action(/^svc_attach_inv:(.+)$/, handleAttachInvoice);
  bot.action("svc_skip_invoice", handleSkipInvoice);

  bot.action(/^svc_edit_amt:(.+)$/, handleEditInstallmentAmount);
  bot.action(/^svc_edit_day:(.+)$/, handleEditInstallmentDay);

  bot.action(/^svc_pg:(\d+)$/, handlePagination);

  bot.action(/^svc_cuotas:(.+)$/, handleInstallmentsList);
  bot.action(/^svc_cuotas_y:([^:]+):(\d{4})$/, handleInstallmentsYear);
  bot.action(/^svc_cuotas_pg:([^:]+):(\d{4}):(\d+)$/, handleInstallmentsListPagination);
  bot.action(/^svc_cuota_detail:(.+)$/, handleInstallmentDetailFromHistory);
  bot.action(/^svc_back_svc:(.+)$/, handleBackToServiceAction);

  bot.action(/^svc_edit_pm:(.+)$/, handleEditPaymentMethod);
  bot.action(/^svc_pm_edit:([^:]+):([^:]+)$/, handleUpdatePaymentMethod);

  bot.action(/^svc_dl_inv:(.+)$/, handleDownloadInvoice);
  bot.action(/^svc_dl_rec:(.+)$/, handleDownloadReceipt);
}

async function openServicesMenu(ctx: Context): Promise<void> {
  if (ctx.callbackQuery) await ctx.answerCbQuery();
  const telegramUserId = ctx.from?.id.toString() || "";
  const services = await getServicesByUser(telegramUserId);
  const breadcrumb = buildBreadcrumb(["Servicios"]);

  if (services.length === 0) {
    await replyOrEdit(ctx, breadcrumb + "No tenés ningún servicio registrado.\n\n<b>¿Qué querés hacer?</b>", {
      parse_mode: "HTML",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      reply_markup: buildServicesEmptyStateKeyboard().reply_markup as any,
    });
    return;
  }

  const serviceList = buildNameListText(services.map((service) => service.name));
  await replyOrEdit(ctx, breadcrumb + serviceList + "\n\n<b>¿Qué querés hacer?</b>", {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: buildServicesSubmenuKeyboard().reply_markup as any,
  });
}

async function handleAddService(ctx: Context): Promise<void> {
  await ctx.answerCbQuery();
  await replyOrEdit(
    ctx,
    "<b>Vas a crear un nuevo servicio</b>\n" +
      "<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, { flow: "create" } as ServiceWizardState);
}

async function handleRegisterInstallment(ctx: Context): Promise<void> {
  const telegramUserId = ctx.from?.id.toString() || "";
  await ctx.answerCbQuery();

  const services = await getServicesByUser(telegramUserId);

  if (services.length === 0) {
    await replyOrEdit(
      ctx,
      "No hay servicios registrados.\nUsa 'Añadir servicio' primero.",
    );
    return;
  }

  const keyboard = buildServiceListKeyboard(services, 0, "svc_pick");
  await replyOrEdit(ctx, "Seleccioná un servicio:", keyboard);
}

async function handleViewServices(ctx: Context): Promise<void> {
  const telegramUserId = ctx.from?.id.toString() || "";
  await ctx.answerCbQuery();

  const services = await getServicesByUser(telegramUserId);

  if (services.length === 0) {
    await replyOrEdit(
      ctx,
      buildBreadcrumb(["Servicios", "Seleccionar"])
        + "No tenés ningún servicio registrado.\n\n<b>¿Qué querés hacer?</b>",
      {
        parse_mode: "HTML",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        reply_markup: buildServicesEmptyStateKeyboard().reply_markup as any,
      },
    );
    return;
  }

  const breadcrumb = buildBreadcrumb(["Servicios", "Seleccionar"]);
  const keyboard = buildServiceListKeyboard(services, 0, "svc_view_pick");
  await replyOrEdit(ctx, breadcrumb + "<b>Seleccioná un servicio:</b>", {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: keyboard.reply_markup as any,
  });
}

/**
 * Shows upcoming unpaid installments for the next 7 days, grouped into
 * three bands: 1-3 days, 4-5 days, and 6-7 days.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleShowUpcoming(ctx: Context): Promise<void> {
  const telegramUserId = ctx.from?.id.toString() || "";
  await ctx.answerCbQuery();

  const installments = await getUpcomingUnpaidInstallments(telegramUserId, 7);

  const breadcrumb = buildBreadcrumb(["Servicios", "Próximos vencimientos"]);
  const backKeyboard = Markup.inlineKeyboard([
    [Markup.button.callback("\u2190 Volver", "menu_servicios")],
  ]);

  if (installments.length === 0) {
    await replyOrEdit(
      ctx,
      breadcrumb + "<b>Sin vencimientos en los próximos 7 días</b>",
      {
        parse_mode: "HTML",
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        reply_markup: backKeyboard.reply_markup as any,
      },
    );
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const cutoff3 = new Date(today);
  cutoff3.setDate(cutoff3.getDate() + 3);
  const cutoff5 = new Date(today);
  cutoff5.setDate(cutoff5.getDate() + 5);

  const groups: Record<string, ServiceInstallment[]> = {
    "3": [],
    "5": [],
    "7": [],
  };
  for (const inst of installments) {
    const due = inst.dueDate.toDate();
    if (due <= cutoff3) groups["3"].push(inst);
    else if (due <= cutoff5) groups["5"].push(inst);
    else groups["7"].push(inst);
  }

  const lines: string[] = [breadcrumb];

  const bands: Array<[string, ServiceInstallment[]]> = [
    ["3", groups["3"]],
    ["5", groups["5"]],
    ["7", groups["7"]],
  ];

  for (const [days, items] of bands) {
    if (items.length === 0) continue;
    lines.push(`<b>Vencimientos en los próximos ${days} días:</b>`);
    for (const inst of items) {
      const dueDate = inst.dueDate.toDate();
      const day = String(dueDate.getDate()).padStart(2, "0");
      const instMonth = String(dueDate.getMonth() + 1).padStart(2, "0");
      lines.push(
        `  • ${escapeHtml(inst.serviceName)}  ${day}/${instMonth}  ${formatARS(inst.amount)}`,
      );
    }
    lines.push("");
  }

  await replyOrEdit(ctx, lines.join("\n").trimEnd(), {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: backKeyboard.reply_markup as any,
  });
}

async function handlePickServiceForAction(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();
  await showServiceActionView(ctx, serviceId);
}

async function handleBackToMenu(ctx: Context): Promise<void> {
  await ctx.answerCbQuery();
  await openServicesMenu(ctx);
}

async function handlePickServiceForInstallment(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];
  const telegramUserId = ctx.from?.id.toString() || "";

  await ctx.answerCbQuery();

  const service = await getServiceById(serviceId);
  if (!service) {
    await replyOrEdit(ctx, "Servicio no encontrado.");
    return;
  }

  const existingInstallments = await getInstallmentsByService(serviceId, telegramUserId);
  const existingMonths = new Set(existingInstallments.map((inst) => inst.dueMonth));
  const now = new Date();
  const availableMonths: string[] = [];
  for (let i = 0; i < 3; i++) {
    const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const dueMonth = `${date.getFullYear()}-${month}`;
    if (!existingMonths.has(dueMonth)) availableMonths.push(dueMonth);
  }

  if (availableMonths.length === 0) {
    await replyOrEdit(
      ctx,
      "No hay meses disponibles para crear cuotas.\n" +
        "Ya tenés cuotas registradas para los próximos 3 meses.",
    );
    return;
  }

  await replyOrEdit(
    ctx,
    `<b>Vas a agregar una nueva cuota para ${escapeHtml(service.name)}</b>\n` +
      "<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "installment",
    serviceId,
    serviceName: service.name,
    availableMonths,
  } as ServiceWizardState);
}


async function handleEditService(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];

  await ctx.answerCbQuery();

  const service = await getServiceById(serviceId);
  const serviceName = service?.name || null;
  if (!serviceName) {
    await replyOrEdit(ctx, "Servicio no encontrado.");
    return;
  }

  const breadcrumb = buildBreadcrumb(["Servicios", serviceName, "Modificar"]);
  const keyboard = buildServiceEditKeyboard(serviceId, serviceName);
  await replyOrEdit(
    ctx,
    breadcrumb + `¿Qué deseas hacer con <b>${escapeHtml(serviceName)}</b>?`,
    {
      parse_mode: "HTML",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      reply_markup: keyboard.reply_markup as any,
    },
  );
}

async function handleRegFromEdit(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];
  const telegramUserId = ctx.from?.id.toString() || "";

  await ctx.answerCbQuery();

  const service = await getServiceById(serviceId);
  const serviceName = service?.name || null;
  if (!serviceName) {
    await replyOrEdit(ctx, "Servicio no encontrado.");
    return;
  }

  const existingInstallments = await getInstallmentsByService(serviceId, telegramUserId);
  const existingMonths = new Set(existingInstallments.map((inst) => inst.dueMonth));
  const now = new Date();
  const availableMonths: string[] = [];
  for (let i = 0; i < 3; i++) {
    const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const dueMonth = `${date.getFullYear()}-${month}`;
    if (!existingMonths.has(dueMonth)) availableMonths.push(dueMonth);
  }

  if (availableMonths.length === 0) {
    await replyOrEdit(
      ctx,
      "No hay meses disponibles para crear cuotas.\n" +
        "Ya tenés cuotas registradas para los próximos 3 meses.",
    );
    return;
  }

  await replyOrEdit(
    ctx,
    `<b>Vas a agregar una nueva cuota para ${escapeHtml(serviceName)}</b>\n` +
      "<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "installment",
    serviceId,
    serviceName,
    availableMonths,
  } as ServiceWizardState);
}

async function handleEditInstallment(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];

  await ctx.answerCbQuery();

  const service = await getServiceById(serviceId);
  const serviceName = service?.name || null;
  if (!serviceName) {
    await replyOrEdit(ctx, "Servicio no encontrado.");
    return;
  }

  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const dueMonth = `${now.getFullYear()}-${month}`;

  const installment = await getInstallment(serviceId, dueMonth);
  if (!installment) {
    await replyOrEdit(
      ctx,
      `No hay cuota registrada para ${serviceName} este mes.`,
    );
    return;
  }

  const breadcrumb = buildBreadcrumb([
    "Servicios",
    serviceName,
    "Cuota detalle",
  ]);
  const text = buildInstallmentDetailText(installment);
  const hasReceipt = !!installment.receiptUrl;
  const hasInvoice = !!installment.invoiceUrl;
  const keyboard = buildInstallmentDetailKeyboard({
    installmentId: installment.id || "",
    isPaid: installment.isPaid,
    hasReceipt,
    hasInvoice,
    backCallback: `svc_back_svc:${serviceId}`,
    backLabel: `\u2190 Volver a ${serviceName}`,
  });
  await replyOrEdit(ctx, breadcrumb + text, {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: keyboard.reply_markup as any,
  });
}

/**
 * Marks an installment as paid from the installment detail view.
 * If the installment already has a stored receipt, skips the receipt-upload
 * scene and re-renders the installment detail. Otherwise enters the receipt scene.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleMarkAsPaid(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];

  await ctx.answerCbQuery();

  const installment = await getInstallmentById(installmentId);
  if (!installment) {
    await replyOrEdit(ctx, "Cuota no encontrada.");
    return;
  }

  await markInstallmentAsPaid(installmentId);

  const hasStoredReceipt = !!installment.receiptUrl;
  if (hasStoredReceipt) {
    const [year, month] = installment.dueMonth.split("-");
    const monthLabel = `${MONTH_NAMES[parseInt(month, 10) - 1]} ${year}`;
    await showInstallmentDetail({
      ctx,
      installmentId,
      backLabel: "← Volver al historial",
      breadcrumbSegments: ["Servicios", installment.serviceName, "Cuotas", monthLabel],
    });
    return;
  }

  await editOrReply(ctx, "✅ Cuota marcada como pagada.");
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "receipt",
    installmentId,
  } as ServiceWizardState);
}

/**
 * Marks the current-month installment as paid from the service action menu.
 * If the installment already has a stored receipt, skips the receipt-upload
 * scene and re-renders the service menu. Otherwise enters the receipt scene.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleMarkAsPaidFromService(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];

  await ctx.answerCbQuery();

  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const dueMonth = `${now.getFullYear()}-${month}`;

  const installment = await getInstallment(serviceId, dueMonth);
  if (!installment) {
    await replyOrEdit(ctx, "No hay cuota registrada para este mes.");
    return;
  }

  await markInstallmentAsPaid(installment.id || "");

  const hasStoredReceipt = !!installment.receiptUrl;
  if (hasStoredReceipt) {
    await showServiceActionView(ctx, serviceId, true);
    return;
  }

  await editOrReply(ctx, "✅ Cuota marcada como pagada.");
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "receipt",
    installmentId: installment.id || "",
  } as ServiceWizardState);
}

async function handleAttachReceipt(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();
  await replyOrEdit(
    ctx,
    "<b>Adjuntar comprobante</b>\n<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "receipt",
    installmentId,
  } as ServiceWizardState);
}

async function handleSkipReceipt(ctx: Context): Promise<void> {
  await ctx.answerCbQuery();
  await replyOrEdit(
    ctx,
    "Podes adjuntar el comprobante luego desde /servicios.",
  );
}

async function handleAttachInvoice(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();
  await replyOrEdit(
    ctx,
    "<b>Adjuntar factura</b>\n<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "invoice",
    installmentId,
  } as ServiceWizardState);
}

async function handleSkipInvoice(ctx: Context): Promise<void> {
  await ctx.answerCbQuery();
  await replyOrEdit(
    ctx,
    "Podes adjuntar la factura luego desde /servicios.",
  );
}


async function handleEditServiceName(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];
  const service = await getServiceById(serviceId);
  const serviceName = service?.name || null;
  await ctx.answerCbQuery();
  await replyOrEdit(
    ctx,
    `<b>Vas a cambiar el nombre de ${escapeHtml(serviceName || "el servicio")}</b>\n` +
      "<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await ctx.reply("<b>¿Cuál es el nuevo nombre del servicio?</b>", { parse_mode: "HTML" });
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "edit_name",
    serviceId,
  } as ServiceWizardState);
}

async function handleDeleteService(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];

  await ctx.answerCbQuery();

  const service = await getServiceById(serviceId);
  const serviceName = service?.name || null;
  if (!serviceName) {
    await replyOrEdit(ctx, "Servicio no encontrado.");
    return;
  }

  const breadcrumb = buildBreadcrumb(["Servicios", serviceName, "Eliminar"]);
  const keyboard = buildDeleteConfirmKeyboard(serviceId);
  await replyOrEdit(
    ctx,
    breadcrumb + `<b>¿Eliminar ${escapeHtml(serviceName)}?</b>\nSe borrarán todas sus cuotas.`,
    { parse_mode: "HTML", ...keyboard },
  );
}

async function handleConfirmDelete(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];

  await ctx.answerCbQuery();

  const service = await getServiceById(serviceId);
  const serviceName = service?.name || null;
  if (serviceName) {
    await deleteService(serviceId);
    await editOrReply(ctx, `✅ Servicio '${serviceName}' eliminado.`);
  }
}

async function handleEditInstallmentAmount(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();
  await replyOrEdit(
    ctx,
    "<b>Modificar monto</b>\n" +
      "<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await ctx.reply("<b>¿Cuál es el nuevo monto?</b>", { parse_mode: "HTML" });
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "edit_amount",
    installmentId,
  } as ServiceWizardState);
}

async function handleEditInstallmentDay(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();
  const installment = await getInstallmentById(installmentId);
  const selectedMonth = installment?.dueMonth || "";
  await replyOrEdit(
    ctx,
    "<b>Cambiar vencimiento</b>\n" +
      "<i>Escribí cancelar en cualquier momento para salir.</i>",
    { parse_mode: "HTML" },
  );
  await ctx.reply("<b>¿Cuál es el nuevo día de vencimiento? (1-31)</b>", { parse_mode: "HTML" });
  await (ctx as KakebotContext).scene.enter(SERVICE_SCENE_ID, {
    flow: "edit_day",
    installmentId,
    selectedMonth,
  } as ServiceWizardState);
}

async function handlePagination(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const page = parseInt(((ctx as any).match as string[])[1], 10);
  const telegramUserId = ctx.from?.id.toString() || "";

  await ctx.answerCbQuery();

  const services = await getServicesByUser(telegramUserId);
  const breadcrumb = buildBreadcrumb(["Servicios", "Selección"]);
  const keyboard = buildServiceListKeyboard(services, page, "svc_view_pick");

  await replyOrEdit(ctx, breadcrumb + "<b>Seleccioná un servicio:</b>", {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: keyboard.reply_markup as any,
  });
}

/**
 * Renders the installment detail view (amount, status, actions). Its sole caller
 * (`handleMarkAsPaid`) uses this render as the confirmation of a just-persisted write,
 * so it always edits via `editOrReply` — a failed edit falls back to a new message
 * instead of leaving the "marked as paid" state unconfirmed.
 *
 * @param {ShowInstallmentDetailParams} params - Context, installment ID, and breadcrumb/back-label overrides.
 */
export async function showInstallmentDetail({
  ctx,
  installmentId,
  backLabel = "Volver al historial",
  breadcrumbSegments = [],
}: ShowInstallmentDetailParams): Promise<void> {
  const installment = await getInstallmentById(installmentId);
  if (!installment) {
    await replyOrEdit(ctx, "No se encontró la cuota.");
    return;
  }

  const breadcrumb = buildBreadcrumb(breadcrumbSegments);
  const text = buildInstallmentDetailText(installment);
  const keyboard = buildInstallmentDetailKeyboard({
    installmentId,
    isPaid: installment.isPaid,
    hasReceipt: !!installment.receiptUrl,
    hasInvoice: !!installment.invoiceUrl,
    backCallback: buildInstallmentHistoryBackCallback(installment),
    backLabel,
  });
  await editOrReply(ctx, breadcrumb + text, {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: keyboard.reply_markup as any,
  });
}

/**
 * Shows a service's installment history: the year selector, newest year first.
 * When only one year has installments, skips the year selector and goes straight to that year's months.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleInstallmentsList(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];
  const telegramUserId = ctx.from?.id.toString() || "";
  await ctx.answerCbQuery();

  const [service, installments] = await Promise.all([
    getServiceById(serviceId),
    getInstallmentsByService(serviceId, telegramUserId),
  ]);
  const serviceName = service?.name || serviceId;

  if (installments.length === 0) {
    await replyOrEdit(ctx, "No hay cuotas registradas para este servicio.");
    return;
  }

  const years = getAvailableYears(installments.map((installment) => installment.dueMonth));

  if (years.length === 1) {
    await renderInstallmentsList({ ctx, installments, year: years[0], page: 0, serviceId, serviceName });
    return;
  }

  const keyboard = buildYearSelectorKeyboard({
    years,
    callbackPrefix: `svc_cuotas_y:${serviceId}`,
    backCallback: `svc_back_svc:${serviceId}`,
    backLabel: `\u2190 Volver a ${serviceName}`,
  });
  await replyOrEdit(
    ctx,
    buildBreadcrumb(["Servicios", serviceName, "Cuotas"]) + "<b>Seleccioná el año</b>",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { parse_mode: "HTML", reply_markup: keyboard.reply_markup as any },
  );
}

/**
 * Shows the first page of a service's installments for a given year.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleInstallmentsYear(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const match = (ctx as any).match as string[];
  const serviceId = match[1];
  const year = match[2];
  await ctx.answerCbQuery();
  await fetchAndRenderInstallmentsList({ ctx, serviceId, year, page: 0 });
}

async function handleBackToServiceAction(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();
  await showServiceActionView(ctx, serviceId);
}

/**
 * Shows another page of a service's installments for a given year.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleInstallmentsListPagination(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const match = (ctx as any).match as string[];
  const serviceId = match[1];
  const year = match[2];
  const page = parseInt(match[3], 10);
  await ctx.answerCbQuery();
  await fetchAndRenderInstallmentsList({ ctx, serviceId, year, page });
}

/**
 * Fetches the service and its installments, then renders one page of the given year.
 *
 * @param {FetchAndRenderInstallmentsListParams} params - Context, service ID, year, and page
 */
async function fetchAndRenderInstallmentsList({
  ctx,
  serviceId,
  year,
  page,
}: FetchAndRenderInstallmentsListParams): Promise<void> {
  const telegramUserId = ctx.from?.id.toString() || "";
  const [service, installments] = await Promise.all([
    getServiceById(serviceId),
    getInstallmentsByService(serviceId, telegramUserId),
  ]);
  await renderInstallmentsList({
    ctx,
    installments,
    year,
    page,
    serviceId,
    serviceName: service?.name || serviceId,
  });
}

/**
 * Renders the paginated installment list of one year, newest month first.
 * Back goes to the year selector only when there is more than one year to pick from;
 * otherwise it returns to the service, since svc_cuotas would skip straight back here.
 *
 * @param {RenderInstallmentsListParams} params - Context, every installment of the service, year, page, service
 */
async function renderInstallmentsList({
  ctx,
  installments,
  year,
  page,
  serviceId,
  serviceName,
}: RenderInstallmentsListParams): Promise<void> {
  const yearInstallments = getItemsForYearDesc(installments, year, (installment) => installment.dueMonth);
  const isMultiYearHistory = hasMultipleYears(installments.map((installment) => installment.dueMonth));
  const breadcrumb = buildBreadcrumb(["Servicios", serviceName, "Cuotas", year]);
  const totalPages = Math.ceil(yearInstallments.length / INSTALLMENTS_PER_PAGE);
  const text = `<b>Seleccioná la cuota a ver.</b>\n\n<i>Página ${page + 1} de ${totalPages}</i>`;
  const keyboard = buildInstallmentListKeyboard({
    installments: yearInstallments,
    year,
    page,
    serviceId,
    backCallback: isMultiYearHistory ? `svc_cuotas:${serviceId}` : `svc_back_svc:${serviceId}`,
    backLabel: isMultiYearHistory ? "\u2190 Volver" : `\u2190 Volver a ${serviceName}`,
  });

  await replyOrEdit(ctx, breadcrumb + text, {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: keyboard.reply_markup as any,
  });
}

async function handleInstallmentDetailFromHistory(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();

  const installment = await getInstallmentById(installmentId);
  if (!installment) {
    await replyOrEdit(ctx, "Cuota no encontrada.");
    return;
  }

  const [year, month] = installment.dueMonth.split("-");
  const monthLabel = `${MONTH_NAMES[parseInt(month, 10) - 1]} ${year}`;
  const breadcrumb = buildBreadcrumb([
    "Servicios",
    installment.serviceName,
    "Cuotas",
    monthLabel,
  ]);

  const text = buildInstallmentDetailText(installment);
  const keyboard = buildInstallmentDetailKeyboard({
    installmentId,
    isPaid: installment.isPaid,
    hasReceipt: !!installment.receiptUrl,
    hasInvoice: !!installment.invoiceUrl,
    backCallback: buildInstallmentHistoryBackCallback(installment),
    backLabel: "\u2190 Volver al historial",
  });

  await replyOrEdit(ctx, breadcrumb + text, {
    parse_mode: "HTML",
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    reply_markup: keyboard.reply_markup as any,
  });
}

/**
 * Shows the payment method selection keyboard for editing an existing service.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleEditPaymentMethod(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const serviceId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();

  const service = await getServiceById(serviceId);
  if (!service) {
    await replyOrEdit(ctx, "Servicio no encontrado.");
    return;
  }

  const currentLabel = service.paymentMethod
    ? PAYMENT_METHOD_LABELS[service.paymentMethod]
    : "Sin configurar";

  await replyOrEdit(ctx, `Vas a modificar el método de pago para <b>${escapeHtml(service.name)}</b>`, {
    parse_mode: "HTML",
  });

  const keyboard = buildPaymentMethodKeyboard(serviceId, "edit");
  await ctx.reply(
    `Método actual: ${currentLabel}\n\n<b>Seleccioná el método de pago</b>`,
    {
      parse_mode: "HTML",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      reply_markup: keyboard.reply_markup as any,
    },
  );
}

/**
 * Handles payment method update from the service edit submenu.
 * Saves the new method and returns to the service action view.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleUpdatePaymentMethod(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const match = (ctx as any).match as string[];
  const serviceId = match[1];
  const method = match[2] as ServicePaymentMethod;

  await updateServicePaymentMethod(serviceId, method);
  await ctx.answerCbQuery("✅ Método de pago actualizado.");
  await showServiceActionView(ctx, serviceId, true);
}

/**
 * Sends the invoice file attached to a service installment.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleDownloadInvoice(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();

  const installment = await getInstallmentById(installmentId);
  const hasInvoice = installment && installment.invoiceUrl;
  if (!hasInvoice) {
    await ctx.reply("No se encontró la factura.");
    return;
  }

  const [year, month] = installment.dueMonth.split("-");
  const monthLabel = `${MONTH_NAMES[parseInt(month, 10) - 1]} ${year}`;
  const filename = `${year}${month}-factura-${installment.serviceName}`;

  await ctx.reply(`Acá tenés la factura de ${monthLabel} para ${installment.serviceName}`);
  const { buffer, extension } = await downloadFromUrl(installment.invoiceUrl as string);
  await ctx.replyWithDocument({ source: buffer, filename: `${filename}.${extension}` });
}

/**
 * Sends the payment receipt file attached to a service installment.
 *
 * @param {Context} ctx - Telegraf context
 */
async function handleDownloadReceipt(ctx: Context): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const installmentId = ((ctx as any).match as string[])[1];
  await ctx.answerCbQuery();

  const installment = await getInstallmentById(installmentId);
  const hasReceipt = installment && installment.receiptUrl;
  if (!hasReceipt) {
    await ctx.reply("No se encontró el comprobante.");
    return;
  }

  const [year, month] = installment.dueMonth.split("-");
  const monthLabel = `${MONTH_NAMES[parseInt(month, 10) - 1]} ${year}`;
  const filename = `${year}${month}-comprobante-de-pago-${installment.serviceName}`;

  await ctx.reply(`Acá tenés el comprobante de pago de ${monthLabel} para ${installment.serviceName}`);
  const { buffer, extension } = await downloadFromUrl(installment.receiptUrl as string);
  await ctx.replyWithDocument({ source: buffer, filename: `${filename}.${extension}` });
}
