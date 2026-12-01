import { NextRequest, NextResponse } from 'next/server';
import { Prisma, prisma } from '@neup/core/database/prisma';
import { canAccess, getProjectAccess } from '@/server/access';

// Read a proforma invoice only when it belongs to the caller's active project.
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await getProjectAccess(request);
  if (!access || !canAccess(access, 'transactions.read')) {
    return NextResponse.json({ status: false, error: { code: 'forbidden', description: 'You do not have access to view documents in this project.' } }, { status: 403 });
  }

  const { id } = await context.params;
  const proforma = await prisma.proforma.findFirst({
    where: { id, document: { projectId: access.projectId, type: 'proforma-invoice' } },
    include: {
      document: { include: {
        events: { orderBy: { createdAt: 'asc' } },
        sourceRelationships: { include: { sourceDocument: { select: { id: true, type: true } } } },
        targetRelationships: { include: { targetDocument: { include: { events: true } } } },
      } },
      customer: { select: { id: true, name: true, type: true } },
      items: { orderBy: { sortIndex: 'asc' } },
      adjustments: true,
    },
  });

  if (!proforma) {
    return NextResponse.json({ status: false, error: { code: 'document_not_found', description: 'Proforma invoice not found.' } }, { status: 404 });
  }

  return NextResponse.json({ status: true, result: proforma });
}

// Update an existing proforma invoice and replace its item rows atomically.
export async function PUT(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const access = await getProjectAccess(request);
  if (!access || !canAccess(access, 'transactions.write')) {
    return NextResponse.json({ status: false, error: { code: 'forbidden', description: 'You do not have access to edit documents in this project.' } }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const items = Array.isArray(body?.items) ? body.items as Array<Record<string, unknown>> : [];
  const numberValue = (value: unknown) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  const customerId = typeof body?.customerId === 'string' ? body.customerId : '';
  const currency = typeof body?.currency === 'string' ? body.currency.trim().toUpperCase() : '';
  const date = typeof body?.date === 'string' ? body.date : '';
  const dueDate = typeof body?.dueDate === 'string' ? body.dueDate : '';
  const exchangeRate = numberValue(body?.exchangeRate);
  if (!customerId || !currency || !date || !dueDate || !items.length || !exchangeRate || exchangeRate <= 0) {
    return NextResponse.json({ status: false, error: { code: 'invalid_proforma', description: 'Customer, currency, dates, exchange rate, and at least one item are required.' } }, { status: 400 });
  }
  const customer = await prisma.party.findFirst({ where: { id: customerId, projectId: access.projectId }, select: { id: true } });
  if (!customer) return NextResponse.json({ status: false, error: { code: 'customer_not_found', description: 'The selected customer is not in this project.' } }, { status: 404 });
  const proforma = await prisma.proforma.findFirst({ where: { id, document: { projectId: access.projectId, type: 'proforma-invoice' } } });
  if (!proforma) return NextResponse.json({ status: false, error: { code: 'document_not_found', description: 'Proforma invoice not found.' } }, { status: 404 });
  const totals = ['subtotal', 'discountValue', 'discountAmount', 'taxTotal', 'total'].map((field) => numberValue(body?.[field]));
  if (totals.some((value) => value === null)) return NextResponse.json({ status: false, error: { code: 'invalid_totals', description: 'Proforma invoice totals must be valid numbers.' } }, { status: 400 });

  const details = body?.details && typeof body.details === 'object' && !Array.isArray(body.details)
    ? body.details as Prisma.InputJsonValue
    : Prisma.JsonNull;
  const updated = await prisma.$transaction(async (tx) => {
    await tx.proforma.update({ where: { id }, data: {
      customerId,
      subject: typeof body?.subject === 'string' && body.subject.trim() ? body.subject.trim() : proforma.subject,
      currency,
      exchangeRate,
      subtotal: totals[0]!,
      discountType: typeof body?.discountType === 'string' ? body.discountType : 'line_items',
      discountValue: totals[1]!,
      discountAmount: totals[2]!,
      taxTotal: totals[3]!,
      total: totals[4]!,
      date: new Date(`${date}T00:00:00.000Z`),
      dueDate: new Date(`${dueDate}T00:00:00.000Z`),
      details,
    } });
    await tx.proformaItem.deleteMany({ where: { proformaId: id } });
    await tx.proformaItem.createMany({ data: items.map((item, index) => ({
      proformaId: id,
      name: String(item.name ?? '').trim(),
      description: typeof item.description === 'string' ? item.description.slice(0, 128) : null,
      quantity: numberValue(item.quantity) ?? 0,
      unit: String(item.unit ?? 'pcs'),
      rate: numberValue(item.rate) ?? 0,
      discountType: typeof item.discountType === 'string' ? item.discountType : 'percentage',
      discountValue: numberValue(item.discountValue) ?? 0,
      discountAmount: numberValue(item.discountAmount) ?? 0,
      taxRate: numberValue(item.taxRate) ?? 0,
      taxAmount: numberValue(item.taxAmount) ?? 0,
      amount: numberValue(item.amount) ?? 0,
      sortIndex: Number.isInteger(item.sortIndex) ? Number(item.sortIndex) : index,
    })) });
    await tx.documentEvent.create({ data: { documentId: id, type: 'updated', performedBy: access.accountId, data: { status: proforma.status } } });
    return tx.proforma.findUnique({ where: { id }, include: { document: { include: { events: { orderBy: { createdAt: 'asc' } }, sourceRelationships: { include: { sourceDocument: { select: { id: true, type: true } } } }, targetRelationships: { include: { targetDocument: { include: { events: true } } } } } }, customer: { select: { id: true, name: true, type: true } }, items: { orderBy: { sortIndex: 'asc' } }, adjustments: true } });
  });
  return NextResponse.json({ status: true, result: updated });
}
